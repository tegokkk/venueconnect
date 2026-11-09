import { createHmac } from 'node:crypto';
import { getAssistantClientKey } from './assistant-guard.js';

const ADVISORY_LOCK_NAMESPACE = 1_447_318_092;
const ADVISORY_LOCK_ID = 1;

export function createSharedAssistantRateLimiter({
  prisma,
  secret,
  maxPerClient = 5,
  maxGlobal = 20,
  windowMs = 60_000,
  now = Date.now
}) {
  if (!prisma || typeof prisma.$transaction !== 'function') {
    throw new TypeError('A Prisma-compatible database client is required');
  }
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new TypeError('The shared rate-limit hashing secret must be at least 32 bytes');
  }

  return async (request) => {
    const timestamp = now();
    const cutoff = new Date(timestamp - windowMs);
    const keyHash = createHmac('sha256', secret)
      .update(getAssistantClientKey(request))
      .digest('hex');

    return prisma.$transaction(async (transaction) => {
      // Serialize limit checks across application instances before counting/inserting.
      await transaction.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock($1::int, $2::int)',
        ADVISORY_LOCK_NAMESPACE,
        ADVISORY_LOCK_ID
      );
      await transaction.$executeRawUnsafe(
        'DELETE FROM "AiRateLimitRequest" WHERE "createdAt" <= $1',
        cutoff
      );

      const [counts] = await transaction.$queryRawUnsafe(`
        SELECT
          COUNT(*) FILTER (WHERE "keyHash" = $1)::int AS "clientCount",
          COUNT(*)::int AS "globalCount"
        FROM "AiRateLimitRequest"
        WHERE "createdAt" > $2
      `, keyHash, cutoff);

      const clientCount = Number(counts?.clientCount ?? 0);
      const globalCount = Number(counts?.globalCount ?? 0);
      if (clientCount >= maxPerClient || globalCount >= maxGlobal) {
        const [oldest] = await transaction.$queryRawUnsafe(`
          SELECT
            MIN("createdAt") FILTER (WHERE "keyHash" = $1) AS "clientOldest",
            MIN("createdAt") AS "globalOldest"
          FROM "AiRateLimitRequest"
          WHERE "createdAt" > $2
        `, keyHash, cutoff);

        const retryDelays = [];
        if (clientCount >= maxPerClient && oldest?.clientOldest) {
          retryDelays.push(new Date(oldest.clientOldest).getTime() + windowMs - timestamp);
        }
        if (globalCount >= maxGlobal && oldest?.globalOldest) {
          retryDelays.push(new Date(oldest.globalOldest).getTime() + windowMs - timestamp);
        }
        return Math.max(1, Math.ceil(Math.max(...retryDelays, 1) / 1000));
      }

      await transaction.$executeRawUnsafe(
        'INSERT INTO "AiRateLimitRequest" ("keyHash", "createdAt") VALUES ($1, $2)',
        keyHash,
        new Date(timestamp)
      );
      return null;
    }, { maxWait: 1_000, timeout: 2_000 });
  };
}
