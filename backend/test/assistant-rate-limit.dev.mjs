import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { prisma } from '../src/server/db/prisma.js';
import { createSharedAssistantRateLimiter } from '../src/server/ai/assistant-rate-limit.service.js';

const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
if (process.env.NODE_ENV === 'production'
  || !['localhost', '127.0.0.1'].includes(databaseUrl.hostname)
  || databaseUrl.pathname !== '/venueconnect_db') {
  throw new Error('Shared rate-limit verification is restricted to the local development database');
}

const secret = randomBytes(32).toString('hex');
const testIps = [
  ...Array.from({ length: 21 }, (_, index) => `198.51.100.${index + 1}`),
  '198.51.101.1'
];
const hashes = testIps.map((ip) => createHmac('sha256', secret).update(ip).digest('hex'));
const fixedNow = Date.now();
let simulatedNow = fixedNow;
const limitA = createSharedAssistantRateLimiter({ prisma, secret, now: () => simulatedNow });
const limitB = createSharedAssistantRateLimiter({ prisma, secret, now: () => simulatedNow });
const request = (ip) => ({ headers: new Headers({ 'x-forwarded-for': ip }) });

try {
  await prisma.$executeRawUnsafe(
    `DELETE FROM "AiRateLimitRequest" WHERE "keyHash" IN (${hashes.map((_, index) => `$${index + 1}`).join(', ')})`,
    ...hashes
  );

  for (let attempt = 0; attempt < 5; attempt += 1) {
    simulatedNow = fixedNow + attempt;
    assert.equal(await limitA(request(testIps[0])), null);
  }
  simulatedNow = fixedNow + 5;
  assert.equal(await limitB(request(testIps[0])), 60);
  simulatedNow = fixedNow + 60_000;
  assert.equal(await limitB(request(testIps[0])), null);

  const globalCheck = createSharedAssistantRateLimiter({
    prisma,
    secret,
    now: () => fixedNow + 120_000
  });
  for (let index = 0; index < 20; index += 1) {
    assert.equal(await globalCheck(request(testIps[index + 1])), null);
  }
  assert.equal(await globalCheck(request(testIps[21])), 60);

  console.log('Shared rate-limit check passed: instances share client and global windows; expired windows reopen.');
} finally {
  await prisma.$executeRawUnsafe(
    `DELETE FROM "AiRateLimitRequest" WHERE "keyHash" IN (${hashes.map((_, index) => `$${index + 1}`).join(', ')})`,
    ...hashes
  );
  await prisma.$disconnect();
}
