import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { Client } from 'pg';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const root = fileURLToPath(new URL('..', import.meta.url));
const storageDirectory = await mkdtemp(path.join(os.tmpdir(), 'venueconnect-registration-'));
const schema = `codex_verify_${randomBytes(6).toString('hex')}`;
const dbUrl = new URL(process.env.DATABASE_URL);
const testUrl = new URL(dbUrl);
testUrl.searchParams.set('schema', schema);
const db = new Client({ connectionString: dbUrl.toString() });
const emails = [];
let serverOutput = '';
const smtpSockets = new Set();
const smtp = createServer((socket) => {
  smtpSockets.add(socket);
  socket.on('close', () => smtpSockets.delete(socket));
  socket.on('error', () => {});
  socket.setEncoding('utf8');
  socket.write('220 localhost ESMTP\r\n');
  let buffer = '';
  let data = '';
  let inData = false;
  socket.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, end).replace(/\r$/, '');
      buffer = buffer.slice(end + 1);
      if (inData) {
        if (line === '.') {
          emails.push(data);
          data = '';
          inData = false;
          socket.write('250 queued\r\n');
        } else data += `${line}\n`;
      } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
      else if (/^AUTH PLAIN/i.test(line)) socket.write('235 authenticated\r\n');
      else if (/^AUTH LOGIN/i.test(line)) socket.write('334 VXNlcm5hbWU6\r\n');
      else if (/^MAIL FROM|^RCPT TO|^RSET/i.test(line)) socket.write('250 OK\r\n');
      else if (/^DATA/i.test(line)) { inData = true; socket.write('354 End data with <CR><LF>.<CR><LF>\r\n'); }
      else if (/^QUIT/i.test(line)) { socket.write('221 Bye\r\n'); socket.end(); }
      else socket.write('235 authenticated\r\n');
    }
  });
});
const availablePort = () => new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const port = probe.address().port;
    probe.close(() => resolve(port));
  });
});
const waitFor = async (predicate, timeoutMs = 60_000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for isolated auth test');
};
const assertStatus = async (response, expected, label) => {
  if (response.status !== expected) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`${label}: expected ${expected}, got ${response.status}: ${body}\n${serverOutput.slice(-3000)}`);
  }
  return response;
};

await db.connect();
let server;
let frontendServer;
try {
  await db.query(`CREATE SCHEMA "${schema}"`);
  const prismaCli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  const migration = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: root, env: { ...process.env, DATABASE_URL: testUrl.toString() }, encoding: 'utf8', timeout: 180_000
  });
  if (migration.status !== 0) throw new Error('Isolated auth migration failed');
  await new Promise((resolve, reject) => {
    smtp.once('error', reject);
    smtp.listen(0, '127.0.0.1', resolve);
  });
  const port = await availablePort();
  const frontendPort = await availablePort();
  const backendBase = `http://127.0.0.1:${port}`;
  const base = `http://127.0.0.1:${frontendPort}`;
  const nextCli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
  server = spawn(process.execPath, [nextCli, 'dev', '--port', String(port)], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      DATABASE_URL: testUrl.toString(),
      BETTER_AUTH_URL: base,
      BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
      SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.address().port),
      SMTP_USER: 'test', SMTP_PASSWORD: 'test', SMTP_FROM: 'test@example.org',
      STORAGE_PROVIDER: 'local', STORAGE_LOCAL_PATH: storageDirectory
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', (chunk) => { serverOutput = `${serverOutput}${chunk.toString()}`.slice(-6000); });
  }
  await waitFor(async () => {
    try { return (await fetch(`${backendBase}/api/health`)).ok; } catch { return false; }
  });
  const frontendRoot = fileURLToPath(new URL('../../frontend/', import.meta.url));
  const frontendCli = fileURLToPath(new URL('../../frontend/node_modules/next/dist/bin/next', import.meta.url));
  frontendServer = spawn(process.execPath, [frontendCli, 'dev', '--port', String(frontendPort)], {
    cwd: frontendRoot,
    env: { ...process.env, NODE_ENV: 'development', BACKEND_API_ORIGIN: backendBase,
      NEXT_PUBLIC_DEV_USER_ID: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  for (const stream of [frontendServer.stdout, frontendServer.stderr]) {
    stream.on('data', (chunk) => { serverOutput = `${serverOutput}${chunk.toString()}`.slice(-6000); });
  }
  await waitFor(async () => {
    try { return (await fetch(`${base}/masuk`)).ok; } catch { return false; }
  });
  const email = `isolated-${randomBytes(4).toString('hex')}@example.org`;
  const password = `TestPass-${randomBytes(12).toString('hex')}!`;
  const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) });
  const registration = await assertStatus(await fetch(`${base}/daftar`), 200, 'registration form');
  const registrationHtml = await registration.text();
  if (!/<input[^>]+id="auth-email"[^>]+required/.test(registrationHtml)
    || !/<input[^>]+id="auth-phone"[^>]+required/.test(registrationHtml)
    || !/<input[^>]+id="auth-identity"[^>]+required/.test(registrationHtml)) {
    throw new Error('Registration must render required email, WhatsApp, and identity inputs');
  }
  function signupBody(address, secret, { phone = '081234567890', category = 'UMUM', file = new File(['%PDF-1.4\nRegistration fixture\n%%EOF'], 'identity.pdf', { type: 'application/pdf' }) } = {}) {
    const body = new FormData();
    for (const [key, value] of Object.entries({ name: 'Isolated Test', email: address, password: secret, phone, category })) {
      if (value !== null) body.append(key, value);
    }
    if (file !== null) body.append('file', file);
    return { method: 'POST', headers: { Origin: base }, body };
  }
  async function signupAndVerify(address, secret, category = 'UMUM') {
    const expectedEmails = emails.length + 1;
    const registration = await assertStatus(await fetch(`${base}/api/v1/registrations`, {
      ...signupBody(address, secret, { category }), signal: AbortSignal.timeout(90_000)
    }), 201, 'signup with identity');
    assert.equal((await registration.json()).data.verificationEmailSent, true, 'verification email was sent');
    const stored = (await db.query(`SELECT u."id", u."emailVerified", u."userType", i."requestedCategory", i."status" FROM "${schema}"."User" u JOIN "${schema}"."IdentityVerification" i ON i."userId" = u."id" WHERE u."email" = $1`, [address])).rows[0];
    assert.equal(stored.emailVerified, false);
    assert.equal(stored.userType, 'EXTERNAL', 'requested internal category grants no access before review');
    assert.equal(stored.requestedCategory, category);
    assert.equal(stored.status, 'PENDING');
    await waitFor(() => emails.length >= expectedEmails);
    const message = emails.at(-1).replace(/=\r?\n/g, '').replace(/=3D/gi, '=');
    const verifyUrl = message.match(/https?:\/\/[^\s<>]+verify-email[^\s<>]+/)?.[0];
    if (!verifyUrl) throw new Error('Verification link was not sent');
    const verifyResponse = await fetch(verifyUrl, { redirect: 'manual' });
    if (![200, 302].includes(verifyResponse.status)) throw new Error(`Verification failed: ${verifyResponse.status}`);
  }
  async function login(address, secret) {
    const response = await assertStatus(await fetch(`${base}/api/auth/sign-in/email`, json({ email: address, password: secret })), 200, 'signin');
    const result = response.headers.get('set-cookie')?.split(';')[0];
    if (!result) throw new Error('Session cookie missing');
    return result;
  }
  await assertStatus(await fetch(`${base}/api/auth/sign-up/email`, json({ name: 'Bypass', email, password, phone: '081234567890' })), 400, 'legacy signup cannot bypass identity');
  for (const phone of [null, '', 'invalid', '123']) {
    await assertStatus(await fetch(`${base}/api/v1/registrations`, signupBody(email, password, { phone })), 400, 'signup requires valid WhatsApp');
  }
  await assertStatus(await fetch(`${base}/api/v1/registrations`, signupBody(email, password, { file: null })), 400, 'signup requires identity');
  await assertStatus(await fetch(`${base}/api/v1/registrations`, signupBody(email, password, { file: new File(['forged PDF'], 'fake.pdf', { type: 'application/pdf' }) })), 400, 'signup rejects forged identity');
  assert.equal((await db.query(`SELECT count(*)::int AS count FROM "${schema}"."User"`)).rows[0].count, 0, 'invalid submissions create no partial accounts');
  assert.equal((await readdir(storageDirectory)).length, 0, 'invalid submissions store no documents');
  await signupAndVerify(email, password);
  const cookie = await login(email, password);
  const me = await assertStatus(await fetch(`${base}/api/v1/me`, { headers: { Cookie: cookie } }), 200, 'session');
  const profile = (await me.json()).data;
  const identityResponse = await assertStatus(await fetch(`${base}/api/v1/me/identity`, { headers: { Cookie: cookie } }), 200, 'registration identity is visible in profile');
  const identity = (await identityResponse.json()).data;
  assert.equal(identity.requestedCategory, 'UMUM');
  assert.equal(identity.storageKey, undefined);
  await assertStatus(await fetch(`${base}/api/v1/identity-verifications/${identity.id}/document`), 401, 'guest cannot download identity');
  await assertStatus(await fetch(`${base}/api/v1/identity-verifications/${identity.id}/document`, { headers: { Cookie: cookie } }), 200, 'owner can download identity');
  const duplicate = await assertStatus(await fetch(`${base}/api/v1/registrations`, signupBody(email, password)), 201, 'duplicate signup has generic response');
  assert.equal((await duplicate.json()).data.submitted, true);
  assert.equal((await readdir(storageDirectory)).length, 1, 'duplicate signup does not store another document');
  if (profile.phone !== '+6281234567890') throw new Error('Signup WhatsApp was not normalized and persisted');
  await assertStatus(await fetch(`${base}/api/auth/update-user`, {
    ...json({ phone: 'invalid' }), headers: { ...json({}).headers, Cookie: cookie }
  }), 400, 'profile rejects invalid WhatsApp');
  await assertStatus(await fetch(`${base}/api/auth/update-user`, {
    ...json({ phone: '081298765432' }), headers: { ...json({}).headers, Cookie: cookie }
  }), 200, 'profile saves WhatsApp');
  const updatedMe = await fetch(`${base}/api/v1/me`, { headers: { Cookie: cookie } });
  if ((await updatedMe.json()).data.phone !== '+6281298765432') throw new Error('Profile WhatsApp update was not persisted');
  if (profile.email !== email || profile.userType !== 'EXTERNAL' || profile.accountCategory !== 'UMUM'
    || profile.roles?.length) throw new Error('Public signup privilege mismatch');
  await assertStatus(await fetch(`${base}/api/v1/admin/assignments`, { headers: { Cookie: cookie } }), 403, 'admin isolation');
  const adminEmail = `isolated-admin-${randomBytes(4).toString('hex')}@polinela.ac.id`;
  const adminPassword = `TestPass-${randomBytes(12).toString('hex')}!`;
  await signupAndVerify(adminEmail, adminPassword, 'DOSEN_PEGAWAI');
  const provision = spawnSync(process.execPath, [fileURLToPath(new URL('./provision-household-admin.mjs', import.meta.url)), adminEmail], {
    cwd: root, env: { ...process.env, DATABASE_URL: testUrl.toString() }, encoding: 'utf8', timeout: 30_000
  });
  if (provision.status !== 0) throw new Error(`Admin provisioning failed: ${provision.stderr.slice(-500)}`);
  const adminCookie = await login(adminEmail, adminPassword);
  await assertStatus(await fetch(`${base}/api/v1/admin/identity-verifications/${identity.id}`, {
    ...json({ decision: 'APPROVED', note: 'Identity checked in isolated test', version: 1 }), headers: { ...json({}).headers, Cookie: adminCookie }
  }), 200, 'admin approves public identity');
  const publicAccount = (await db.query(`SELECT "userType", "accountCategory" FROM "${schema}"."User" WHERE "id" = $1`, [profile.id])).rows[0];
  assert.equal(publicAccount.userType, 'EXTERNAL');
  assert.equal(publicAccount.accountCategory, 'UMUM');
  const staffEmail = `isolated-staff-${randomBytes(4).toString('hex')}@polinela.ac.id`;
  const staffPassword = `TestPass-${randomBytes(12).toString('hex')}!`;
  await signupAndVerify(staffEmail, staffPassword, 'MAHASISWA');
  await assertStatus(await fetch(`${base}/api/v1/admin/accounts?email=${encodeURIComponent(staffEmail)}`, {
    headers: { Cookie: adminCookie }
  }), 200, 'institutional lookup');
  const student = await assertStatus(await fetch(`${base}/api/v1/admin/accounts`, {
    ...json({ email: staffEmail, category: 'MAHASISWA', verificationReference: 'ISOLATED-TEST-REF' }),
    headers: { ...json({}).headers, Cookie: adminCookie }
  }), 200, 'institutional authorization');
  const authorized = (await student.json()).data;
  if (authorized.accountCategory !== 'MAHASISWA' || !authorized.roles.includes('MEMBER')) {
    throw new Error('Institutional member authorization failed');
  }
  const staffCookie = await login(staffEmail, staffPassword);
  await assertStatus(await fetch(`${base}/api/v1/admin/accounts`, {
    ...json({ email: staffEmail, category: 'PAYMENT_VERIFIER', verificationReference: 'ISOLATED-TEST-REF' }),
    headers: { ...json({}).headers, Cookie: adminCookie }
  }), 200, 'verifier authorization');
  await assertStatus(await fetch(`${base}/api/v1/me`, { headers: { Cookie: staffCookie } }), 401, 'session revocation');
  const buildingId = randomUUID();
  await db.query(`INSERT INTO "${schema}"."Building" ("id", "slug", "name", "updatedAt") VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
    [buildingId, `auth-test-${randomBytes(4).toString('hex')}`, 'Auth test building']);
  const assignmentResponse = await assertStatus(await fetch(`${base}/api/v1/admin/assignments`, {
    ...json({ userEmail: staffEmail, buildingId, role: 'APPROVER' }),
    headers: { ...json({}).headers, Cookie: adminCookie }
  }), 201, 'building assignment');
  const assignmentId = (await assignmentResponse.json()).data.id;
  await assertStatus(await fetch(`${base}/api/v1/admin/assignments/${assignmentId}`, {
    method: 'DELETE', headers: { Origin: base, Cookie: adminCookie }
  }), 200, 'building assignment removal');
  const staffSession = await login(staffEmail, staffPassword);
  await assertStatus(await fetch(`${base}/api/v1/admin/accounts/${authorized.id}`, {
    method: 'PATCH', headers: { ...json({}).headers, Cookie: adminCookie },
    body: JSON.stringify({ isActive: false, verificationReference: 'ISOLATED-TEST-REF' })
  }), 200, 'account deactivation');
  await assertStatus(await fetch(`${base}/api/v1/me`, { headers: { Cookie: staffSession } }), 401, 'deactivated session');
  await assertStatus(await fetch(`${base}/api/v1/admin/accounts/${authorized.id}`, {
    method: 'PATCH', headers: { ...json({}).headers, Cookie: adminCookie },
    body: JSON.stringify({ isActive: true, verificationReference: 'ISOLATED-TEST-REF' })
  }), 200, 'account reactivation');
  console.log('ISOLATED_AUTH_OK frontend_proxy=1 signup=1 verification=1 signin=1 public_role=1 admin_forbidden=1 admin_provision=1 institutional_authorization=1 session_revoked=1 assignment=1 account_status=1');
} catch (error) {
  throw new Error(`${error.message}\n${serverOutput.slice(-3000)}`);
} finally {
  if (frontendServer && !frontendServer.killed) {
    frontendServer.kill();
    await Promise.race([
      new Promise((resolve) => frontendServer.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
  }
  if (server && !server.killed) {
    server.kill();
    await Promise.race([
      new Promise((resolve) => server.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
  }
  for (const socket of smtpSockets) socket.destroy();
  await new Promise((resolve) => smtp.close(resolve));
  if (/^codex_verify_[0-9a-f]{12}$/.test(schema)) await db.query(`DROP SCHEMA "${schema}" CASCADE`);
  await db.end();
  assert.ok(path.resolve(storageDirectory).startsWith(path.join(path.resolve(os.tmpdir()), 'venueconnect-registration-')));
  await rm(storageDirectory, { recursive: true, force: true });
}
