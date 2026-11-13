import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { hashPassword } from 'better-auth/crypto';

const port = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => { const value = server.address().port; server.close(() => resolve(value)); });
});

export async function previewRoleBrowser({ prisma, databaseUrl, storageDirectory, actors, pendingBookingId }) {
  const password = `Fixture-${randomBytes(14).toString('hex')}!`;
  const hashed = await hashPassword(password);
  for (const user of Object.values(actors)) {
    await prisma.authAccount.create({ data: { id: randomUUID(), userId: user.id, accountId: user.id, providerId: 'credential', password: hashed } });
  }
  const backendPort = await port();
  const frontendPort = await port();
  const backendBase = `http://127.0.0.1:${backendPort}`;
  const base = `http://127.0.0.1:${frontendPort}`;
  const backendRoot = fileURLToPath(new URL('..', import.meta.url));
  const frontendRoot = fileURLToPath(new URL('../../frontend/', import.meta.url));
  const children = [];
  function start(root, selectedPort, env) {
    const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', String(selectedPort)], {
      cwd: root, env: { ...process.env, ...env, NODE_ENV: 'development', NEXT_DIST_DIR: '.next-release-check' },
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
    });
    child.stdout.resume();
    child.stderr.resume();
    children.push(child);
    return child;
  }
  const stopFile = path.join(storageDirectory, 'stop-preview');
  try {
    start(backendRoot, backendPort, { DATABASE_URL: databaseUrl, BETTER_AUTH_URL: base,
      BETTER_AUTH_SECRET: randomBytes(32).toString('hex'), STORAGE_PROVIDER: 'local', STORAGE_LOCAL_PATH: storageDirectory,
      PUBLIC_RENTAL_OPEN: 'true', AI_ASSISTANT_ENABLED: 'false' });
    start(frontendRoot, frontendPort, { BACKEND_API_ORIGIN: backendBase });
    const deadline = Date.now() + 180_000;
    let ready = false;
    while (Date.now() < deadline) {
      if (children.some((child) => child.exitCode !== null)) throw new Error('Preview server exited');
      try {
        ready = (await fetch(`${backendBase}/api/health`, { signal: AbortSignal.timeout(5000) })).ok
          && (await fetch(`${base}/masuk`, { signal: AbortSignal.timeout(15_000) })).ok;
      } catch { /* Wait for these isolated servers to compile. */ }
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (!ready) throw new Error('Preview startup timed out');
    const file = path.join(storageDirectory, 'browser-session.json');
    await writeFile(file, JSON.stringify({ base, actors: Object.fromEntries(Object.entries(actors).map(([role, user]) => [role, { email: user.email, password }])), pendingBookingId, stopFile }), { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ previewReady: true, sessionFile: file, base }));
    const expires = Date.now() + 20 * 60_000;
    while (Date.now() < expires) {
      try { await access(stopFile); break; } catch { /* Stop file is created after browser QA. */ }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  } finally {
    for (const child of children) {
      if (child.exitCode !== null) continue;
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      else child.kill('SIGTERM');
    }
  }
}
