import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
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
  if (migrated.status !== 0) throw new Error('Isolated booking migration failed');
  process.env.DATABASE_URL = testUrl.toString();
  ({ prisma } = await import('../src/server/db/prisma.js'));
  const { bookingService } = await import('../src/server/services/booking.service.js');
  const requester = await prisma.user.create({ data: {
    email: `booking-test-${randomBytes(4).toString('hex')}@example.org`, name: 'Booking Test',
    userType: 'EXTERNAL', accountCategory: 'UMUM', emailVerified: true
  } });
  const building = await prisma.building.create({ data: {
    slug: `isolated-${randomBytes(4).toString('hex')}`, name: 'Isolated Test Building'
  } });
  const facility = await prisma.facility.create({ data: { name: `Projector ${randomBytes(4).toString('hex')}` } });
  await prisma.buildingFacility.create({ data: { buildingId: building.id, facilityId: facility.id, detail: '1 unit' } });
  const rate = await prisma.buildingRate.create({ data: {
    buildingId: building.id, name: 'Approved test rate', audienceType: 'EXTERNAL',
    amount: '100000', currency: 'IDR', unit: 'event', isBookable: true,
    maxDurationMinutes: 180, validFrom: new Date(Date.now() - 86_400_000)
  } });
  const startsAt = new Date(Date.now() + 7 * 86_400_000);
  const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
  const quote = await bookingService.getRentalQuote(building.id, startsAt.toISOString(), endsAt.toISOString());
  assert.equal(quote.id, rate.id);
  const data = {
    buildingId: building.id, bookingType: 'RENTAL', applicantCategory: 'UMUM',
    eventName: 'Booking consistency test', startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
    requestedFacilityIds: [facility.id], requestKey: randomUUID(),
    rateConfirmation: { id: quote.id, amount: quote.amount, updatedAt: quote.updatedAt }
  };
  const first = await bookingService.createBooking(data, requester.id);
  assert.equal(first.requestedFacilities?.[0]?.name, facility.name);
  assert.equal(first.rateSnapshot?.amount, quote.amount);
  const retry = await bookingService.createBooking(data, requester.id);
  assert.equal(retry.id, first.id);
  assert.equal(await prisma.booking.count(), 1);
  await assert.rejects(bookingService.createBooking({ ...data, eventName: 'Changed request' }, requester.id),
    (error) => error.code === 'CONFLICT');
  await prisma.buildingRate.update({ where: { id: rate.id }, data: { amount: '120000' } });
  await assert.rejects(bookingService.createBooking({ ...data, requestKey: randomUUID() }, requester.id),
    (error) => error.code === 'CONFLICT');
  console.log('ISOLATED_BOOKING_OK quote=1 facility_snapshot=1 retry_idempotent=1 key_conflict=1 stale_rate_rejected=1');
} finally {
  if (prisma) await prisma.$disconnect();
  if (/^codex_verify_[0-9a-f]{12}$/.test(schema)) await db.query(`DROP SCHEMA "${schema}" CASCADE`);
  await db.end();
}
