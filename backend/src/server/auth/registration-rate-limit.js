import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { prisma } from '@/server/db/prisma';

function getClientIpKey(request) {
  const raw = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() || '';
  return raw.length <= 45 && isIP(raw) ? raw : 'unknown';
}

export async function limitRegistration(request) {
  const now = Date.now();
  const windowMs = 3_600_000;
  const client = createHash('sha256').update('registration:' + getClientIpKey(request)).digest('hex');
  const buckets = [
    { key: 'registration:client:' + client, max: process.env.NODE_ENV === 'production' ? 5 : 100 },
    { key: 'registration:global', max: 500 }
  ];
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1447318092, 2)`;
    await tx.authRateLimit.deleteMany({ where: { key: { startsWith: 'registration:' }, lastRequest: { lte: BigInt(now - windowMs) } } });
    const existing = await tx.authRateLimit.findMany({ where: { key: { in: buckets.map(({ key }) => key) } } });
    for (const bucket of buckets) {
      const row = existing.find(({ key }) => key === bucket.key);
      if (row && row.count >= bucket.max) return Math.max(1, Math.ceil((Number(row.lastRequest) + windowMs - now) / 1000));
    }
    for (const { key } of buckets) {
      await tx.authRateLimit.upsert({ where: { key },
        create: { id: randomUUID(), key, count: 1, lastRequest: BigInt(now) }, update: { count: { increment: 1 } } });
    }
    return null;
  });
}
