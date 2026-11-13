import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { Client } from 'pg';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
const source = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(source.hostname)) throw new Error('Identity verification test requires a local database');
const schema = `codex_identity_${randomBytes(6).toString('hex')}`;
const isolated = new URL(source);
isolated.searchParams.set('schema', schema);
const db = new Client({ connectionString: source.toString() });
const directory = await mkdtemp(path.join(os.tmpdir(), 'venueconnect-identity-'));
let prisma;
await db.connect();
try {
  await db.query(`CREATE SCHEMA "${schema}"`);
  const cli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  const migration = spawnSync(process.execPath, [cli, 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, DATABASE_URL: isolated.toString() }, encoding: 'utf8', timeout: 180_000, windowsHide: true
  });
  assert.equal(migration.status, 0, 'isolated migrations');
  process.env.DATABASE_URL = isolated.toString();
  process.env.NODE_ENV = 'test';
  process.env.STORAGE_PROVIDER = 'local';
  process.env.STORAGE_LOCAL_PATH = directory;
  ({ prisma } = await import('../src/server/db/prisma.js'));
  process.env.NODE_ENV = 'development';
  const { identityVerificationService } = await import('../src/server/services/identity-verification.service.js');
  const own = await import('../src/app/api/v1/me/identity/route.js');
  const queue = await import('../src/app/api/v1/admin/identity-verifications/route.js');
  const review = await import('../src/app/api/v1/admin/identity-verifications/[id]/route.js');
  const document = await import('../src/app/api/v1/identity-verifications/[id]/document/route.js');
  const createUser = (email) => prisma.user.create({ data: { name: 'Isolated identity test', email, emailVerified: true, userType: 'EXTERNAL', accountCategory: 'UMUM' } });
  const applicant = await createUser('identity-test@students.polinela.ac.id');
  const other = await createUser('identity-other@polinela.ac.id');
  const external = await createUser('identity-public@example.org');
  const admin = await createUser('identity-admin@polinela.ac.id');
  const adminRole = await prisma.role.create({ data: { name: 'ADMIN' } });
  await prisma.userRole.create({ data: { userId: admin.id, roleId: adminRole.id } });
  const request = (user, method = 'GET', body) => new Request('http://localhost/api/v1/me/identity', {
    method, headers: { 'x-user-id': user.id, ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
  });
  const upload = () => {
    const form = new FormData();
    form.append('category', 'MAHASISWA');
    form.append('file', new File(['%PDF-1.4\nIdentity test\n%%EOF'], 'private-ktm.pdf', { type: 'application/pdf' }));
    return form;
  };
  assert.equal((await queue.GET(request(applicant))).status, 403, 'applicant cannot access admin queue');
  assert.equal((await own.POST(request(external, 'POST', upload()))).status, 400, 'external email cannot claim institution');
  process.env.NODE_ENV = 'production';
  await assert.rejects(identityVerificationService.submit(applicant.id, 'MAHASISWA', upload().get('file')), /belum dibuka/, 'production identity collection requires approved service information');
  process.env.NODE_ENV = 'development';
  const submissions = await Promise.all([own.POST(request(applicant, 'POST', upload())), own.POST(request(applicant, 'POST', upload()))]);
  assert.deepEqual(submissions.map((r) => r.status).sort(), [201, 409], 'concurrent upload creates exactly one pending request');
  let record = (await (await own.GET(request(applicant))).json()).data;
  assert.equal(record.requestedCategory, 'MAHASISWA');
  assert.equal(record.storageKey, undefined, 'DTO does not expose storage key');
  assert.equal((await prisma.user.findUnique({ where: { id: applicant.id } })).accountCategory, 'UMUM', 'upload does not grant internal access');
  assert.equal((await readdir(directory)).length, 1, 'only committed file remains');
  const params = () => ({ params: Promise.resolve({ id: record.id }) });
  assert.equal((await document.GET(request(other), params())).status, 404, 'other applicant cannot download identity');
  const downloaded = await document.GET(request(applicant), params());
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers.get('cache-control'), /no-store/);
  assert.match(await downloaded.text(), /Identity test/);
  assert.equal((await document.GET(request(admin), params())).status, 200, 'admin can inspect identity');
  assert.equal((await review.POST(request(applicant, 'POST', { decision: 'APPROVED', note: 'No privilege', version: 1 }), params())).status, 403);
  assert.equal((await review.POST(request(admin, 'POST', { decision: 'REJECTED', note: 'Please upload an active KTM', version: 99 }), params())).status, 409, 'stale version rejected');
  assert.equal((await review.POST(request(admin, 'POST', { decision: 'REJECTED', note: 'Please upload an active KTM', version: 1 }), params())).status, 200);
  const oldKey = (await prisma.identityVerification.findUnique({ where: { id: record.id } })).storageKey;
  assert.equal((await own.POST(request(applicant, 'POST', upload()))).status, 201);
  record = await identityVerificationService.getMine(applicant.id);
  assert.equal(record.version, 2);
  assert.equal((await readdir(directory)).includes(oldKey), false, 'replaced rejected document removed');
  await prisma.authSession.create({ data: { id: randomUUID(), userId: applicant.id, token: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() + 86_400_000) } });
  const decisions = await Promise.all([
    review.POST(request(admin, 'POST', { decision: 'APPROVED', note: 'Checked against isolated test record', version: 2 }), params()),
    review.POST(request(admin, 'POST', { decision: 'APPROVED', note: 'Concurrent duplicate decision', version: 2 }), params())
  ]);
  assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  const updated = await prisma.user.findUnique({ where: { id: applicant.id }, include: { roles: { include: { role: true } } } });
  assert.equal(updated.userType, 'INTERNAL');
  assert.equal(updated.accountCategory, 'MAHASISWA');
  assert.deepEqual(updated.roles.map(({ role }) => role.name), ['MEMBER'], 'identity approval never grants operator privileges');
  assert.equal(await prisma.authSession.count({ where: { userId: applicant.id } }), 0, 'old sessions revoked');
  assert.equal((await own.POST(request(applicant, 'POST', upload()))).status, 409, 'approved account cannot replace authorization');
  assert.ok(await prisma.auditEvent.count({ where: { entityType: 'IdentityVerification' } }) >= 5);
  assert.ok(await prisma.notification.count({ where: { userId: applicant.id } }) >= 2);
  assert.equal((await own.POST(request(other, 'POST', upload()))).status, 201);
  const accounts = await import('../src/app/api/v1/admin/accounts/route.js');
  assert.equal((await accounts.POST(request(admin, 'POST', { email: other.email, category: 'MAHASISWA', verificationReference: 'ISOLATED-OFFICIAL-REFERENCE' }))).status, 200);
  assert.equal((await identityVerificationService.getMine(other.id)).status, 'APPROVED', 'manual institutional authorization reconciles pending identity');
  const jobs = await import('../src/app/api/internal/jobs/expire-bookings/route.js');
  process.env.JOB_SECRET = randomBytes(32).toString('hex');
  const jobRequest = (method = 'GET', secret = process.env.JOB_SECRET) => new Request('http://localhost/api/internal/jobs/expire-bookings', { method, headers: { authorization: `Bearer ${secret}` } });
  assert.equal((await jobs.GET(jobRequest('GET', 'invalid'))).status, 401);
  assert.equal((await jobs.GET(jobRequest())).status, 503, 'job with no successful run is unhealthy');
  assert.equal((await jobs.POST(jobRequest('POST'))).status, 200);
  assert.equal((await jobs.GET(jobRequest())).status, 200, 'successful scheduled execution is persisted');
  await prisma.jobState.update({ where: { name: 'expire-bookings' }, data: { lastSuccessAt: new Date(Date.now() - 600_000) } });
  assert.equal((await jobs.GET(jobRequest())).status, 503, 'stale scheduler is unhealthy');
  const { bookingService } = await import('../src/server/services/booking.service.js');
  process.env.NODE_ENV = 'production';
  await assert.rejects(bookingService.createBooking({ bookingType: 'RENTAL' }, external.id), /belum dibuka/, 'production rejects rental before payment configuration');
  process.env.NODE_ENV = 'development';
  console.log('IDENTITY_ISOLATED_OK upload, isolation, download, revision, concurrency, category, sessions, audit');
} finally {
  if (prisma) await prisma.$disconnect();
  if (!/^codex_identity_[a-f0-9]{12}$/.test(schema)) throw new Error('Invalid cleanup schema');
  await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await db.end();
  const target = path.resolve(directory);
  if (!target.startsWith(path.join(path.resolve(os.tmpdir()), 'venueconnect-identity-'))) throw new Error('Invalid cleanup directory');
  await rm(target, { recursive: true, force: true });
}
