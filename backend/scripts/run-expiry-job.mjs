import fs from 'node:fs';
import path from 'node:path';

// Read .env if available
const envPath = path.resolve(process.cwd(), '.env');
let jobSecret = process.env.JOB_SECRET || '';
let baseUrl = process.env.BACKEND_API_ORIGIN || 'http://127.0.0.1:3001';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...rest] = trimmed.split('=');
    const val = rest.join('=').replace(/^["']|["']$/g, '').trim();
    if (key === 'JOB_SECRET' && !jobSecret) jobSecret = val;
    if (key === 'BACKEND_API_ORIGIN' && baseUrl === 'http://127.0.0.1:3001') baseUrl = val;
  }
}

if (!jobSecret) {
  console.error('[Expiry Job] Error: JOB_SECRET is not configured in backend/.env');
  process.exit(1);
}

const endpoint = `${baseUrl.replace(/\/+$/, '')}/api/internal/jobs/expire-bookings`;

console.log(`[Expiry Job] Calling ${endpoint} at ${new Date().toISOString()}...`);

try {
  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(30_000),
    headers: {
      Authorization: `Bearer ${jobSecret}`,
      'Content-Type': 'application/json'
    }
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error(`[Expiry Job] HTTP Error ${response.status}:`, body);
    process.exit(1);
  }

  console.log('[Expiry Job] Pemeriksaan selesai dengan sukses:');
  console.log(`- Total tagihan diperiksa: ${body.found ?? 0}`);
  console.log(`- Booking dibatalkan/expire: ${body.expired ?? 0}`);
  console.log(`- Ditahan (Menunggu Verifikasi BLU): ${body.heldForVerification ?? 0}`);
  console.log(`- Gagal: ${body.failed ?? 0}`);
} catch (err) {
  console.error('[Expiry Job] Network or Server Error:', err.message);
  process.exit(1);
}
