import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const healthFile = '/tmp/venueconnect-expiry-health.json';
if (process.argv.includes('--health')) {
  try {
    const state = JSON.parse(await readFile(healthFile, 'utf8'));
    if (!state.healthy || Date.now() - state.checkedAt > 180_000) process.exitCode = 1;
  } catch { process.exitCode = 1; }
} else {
  const base = process.env.BACKEND_API_ORIGIN || 'http://backend:3001';
  const secret = process.env.JOB_SECRET;
  if (!secret || secret.length < 32) throw new Error('JOB_SECRET must contain at least 32 characters');
  const endpoint = new URL('/api/internal/jobs/expire-bookings', base);
  let stopping = false;
  process.on('SIGTERM', () => { stopping = true; });
  process.on('SIGINT', () => { stopping = true; });
  while (!stopping) {
    let healthy = false;
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(30_000) });
      const result = await response.json();
      if (!response.ok || result.failed > 0) throw new Error('Expiry execution failed');
      const check = await fetch(endpoint, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15_000) });
      healthy = check.ok && (await check.json()).healthy === true;
      if (!healthy) console.error(JSON.stringify({ event: 'expiry.attention_required', reason: 'Job health or payment verification SLA' }));
      console.log(JSON.stringify({ event: 'expiry.completed', ...result }));
    } catch { console.error(JSON.stringify({ event: 'expiry.failed' })); }
    await writeFile(healthFile, JSON.stringify({ healthy, checkedAt: Date.now() }), { mode: 0o600 });
    if (!stopping) await delay(60_000);
  }
}
