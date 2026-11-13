import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { validateProductionEnvironment } from './validate-production-env.mjs';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
const database = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(database.hostname)) throw new Error('Production smoke test only accepts a local database');
const probe = createServer();
const port = await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => { const selected = probe.address().port; probe.close(() => resolve(selected)); });
});
const env = { ...process.env, NODE_ENV: 'production', NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || '.next-release-check',
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'), JOB_SECRET: randomBytes(32).toString('hex'),
  BETTER_AUTH_URL: 'https://venueconnect.example.org', PUBLIC_RENTAL_OPEN: 'false',
  SERVICE_CONTACT_EMAIL: '', SERVICE_HOURS: '', SERVICE_DATA_RETENTION_POLICY: '', SERVICE_POLICY_REFERENCE: '',
  SMTP_HOST: 'smtp.example.invalid', SMTP_PORT: '587', SMTP_USER: 'test-only', SMTP_PASSWORD: 'test-only', SMTP_FROM: 'test@example.org',
  STORAGE_PROVIDER: 's3', STORAGE_S3_BUCKET: 'test-only-private', STORAGE_S3_REGION: 'ap-southeast-1',
  STORAGE_S3_ENDPOINT: 'https://storage.example.invalid', AWS_ACCESS_KEY_ID: 'test-only', AWS_SECRET_ACCESS_KEY: 'test-only',
  AI_ASSISTANT_ENABLED: 'false' };
validateProductionEnvironment(env);
const root = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const server = spawn(process.execPath, [cli, 'start', '--hostname', '127.0.0.1', '--port', String(port)], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let exited = false;
server.on('exit', () => { exited = true; });
// Drain logs without publishing provider information or environment values.
server.stdout.resume();
server.stderr.resume();
const base = `http://127.0.0.1:${port}`;
try {
  const deadline = Date.now() + 60_000;
  let ready = false;
  while (Date.now() < deadline && !exited) {
    try { ready = (await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(3000) })).ok; } catch { /* Wait for this test's server. */ }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(ready, true, 'production server and database health');
  const response = await fetch(`${base}/api/v1/service-info`);
  assert.equal(response.status, 200);
  const info = (await response.json()).data;
  assert.equal(info.rentalOpen, false);
  assert.equal(info.identityOpen, false);
  assert.equal(info.payment, null);
  assert.equal((await fetch(`${base}/api/v1/me`, { headers: { 'x-user-id': randomUUID() } })).status, 401, 'development identity header cannot bypass production authentication');
  assert.equal((await fetch(`${base}/api/v1/admin/identity-verifications`)).status, 401);
  assert.equal((await fetch(`${base}/api/internal/jobs/expire-bookings`)).status, 401);
  console.log('PRODUCTION_SMOKE_OK runtime_service_gates=1 auth=1 dev_header_denied=1 job_auth=1');
} finally {
  if (!exited) {
    server.kill();
    await new Promise((resolve) => { server.once('exit', resolve); setTimeout(resolve, 5000); });
  }
}
