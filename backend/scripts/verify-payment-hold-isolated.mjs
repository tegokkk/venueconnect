import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Client } from 'pg';
import { fileURLToPath } from 'node:url';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const schema = `codex_verify_${randomBytes(6).toString('hex')}`;
const dbUrl = new URL(process.env.DATABASE_URL);
const testUrl = new URL(dbUrl);
testUrl.searchParams.set('schema', schema);
const db = new Client({ connectionString: dbUrl.toString() });
await db.connect();
let prisma;
try {
  await db.query(`CREATE SCHEMA "${schema}"`);
  const cli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  const migrated = spawnSync(process.execPath, [cli, 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: testUrl.toString() }, encoding: 'utf8', timeout: 180_000
  });
  if (migrated.status !== 0) throw new Error('Isolated payment migration failed');
  process.env.DATABASE_URL = testUrl.toString();
  ({ prisma } = await import('../src/server/db/prisma.js'));
  const { bookingExpiryService } = await import('../src/server/services/booking-expiry.service.js');
  const { paymentService } = await import('../src/server/services/payment.service.js');
  const requester = await prisma.user.create({ data: {
    email: `payment-test-${randomBytes(4).toString('hex')}@example.org`, name: 'Payment Test',
    userType: 'EXTERNAL', accountCategory: 'UMUM', emailVerified: true
  } });
  const verifier = await prisma.user.create({ data: {
    email: `verifier-test-${randomBytes(4).toString('hex')}@polinela.ac.id`, name: 'Verifier Test',
    userType: 'INTERNAL', emailVerified: true
  } });
  const building = await prisma.building.create({ data: { slug: `isolated-${randomBytes(4).toString('hex')}`, name: 'Isolated Test Building' } });
  const dueAt = new Date(Date.now() - 60_000);
  const timely = new Date(dueAt.getTime() - 60_000);
  async function makeCase(suffix, proofUploadedAt) {
    const startsAt = new Date(Date.now() + 7 * 86_400_000 + suffix * 86_400_000);
    const booking = await prisma.booking.create({ data: {
      publicReference: `ISOLATED-${suffix}-${randomBytes(4).toString('hex')}`,
      requesterId: requester.id, buildingId: building.id, bookingType: 'RENTAL',
      applicantCategory: 'UMUM', eventName: 'Payment hold test', startsAt,
      endsAt: new Date(startsAt.getTime() + 3_600_000), status: 'AWAITING_PAYMENT', paymentDueAt: dueAt,
      rateSnapshot: { amount: '100000', currency: 'IDR' }
    } });
    const payment = await prisma.payment.create({ data: {
      bookingId: booking.id, amount: '100000', currency: 'IDR',
      status: 'PENDING_VERIFICATION', dueAt,
      ...(proofUploadedAt ? {
        proofStorageKey: `private-documents/isolated-${suffix}.pdf`,
        proofFileName: 'isolated.pdf', proofFileSize: 128,
        proofMimeType: 'application/pdf', proofUploadedAt
      } : {})
    } });
    return { booking, payment };
  }
  const heldAndVerified = await makeCase(1, timely);
  const heldAndRejected = await makeCase(2, timely);
  const noProof = await makeCase(3, null);
  const batch = await bookingExpiryService.expireAllOverdueBookings({ cutoff: new Date() });
  assert.equal(batch.expiredCount, 1);
  assert.equal(batch.heldForVerificationCount, 2);
  assert.equal(batch.failedCount, 0);
  assert.equal((await prisma.booking.findUnique({ where: { id: heldAndVerified.booking.id } })).status, 'AWAITING_PAYMENT');
  assert.equal((await prisma.booking.findUnique({ where: { id: noProof.booking.id } })).status, 'EXPIRED');
  await paymentService.verifyPayment(heldAndVerified.payment.id, verifier.id);
  assert.equal((await prisma.booking.findUnique({ where: { id: heldAndVerified.booking.id } })).status, 'CONFIRMED');
  await paymentService.rejectManualPayment(heldAndRejected.payment.id, verifier.id, 'Bukti tidak cocok');
  assert.equal((await prisma.booking.findUnique({ where: { id: heldAndRejected.booking.id } })).status, 'EXPIRED');
  console.log('ISOLATED_PAYMENT_HOLD_OK held=2 expired_without_proof=1 verified_after_due=1 rejected_after_due=1');
} finally {
  if (prisma) await prisma.$disconnect();
  if (/^codex_verify_[0-9a-f]{12}$/.test(schema)) await db.query(`DROP SCHEMA "${schema}" CASCADE`);
  await db.end();
}
