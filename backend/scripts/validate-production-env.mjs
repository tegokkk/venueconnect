import { pathToFileURL } from 'node:url';
import { getServiceInfo } from '../src/server/config/service-info.js';

export function validateProductionEnvironment(env) {
  if (env.NODE_ENV !== 'production') return;
  const errors = [];
  for (const key of ['BETTER_AUTH_SECRET', 'JOB_SECRET']) {
    if (typeof env[key] !== 'string' || env[key].length < 32 || /replace|example|changeme/i.test(env[key])) errors.push(key);
  }
  try {
    const url = new URL(env.BETTER_AUTH_URL);
    const allowHttp = env.ALLOW_HTTP_ORIGIN === 'true';
    const validProtocol = url.protocol === 'https:' || (allowHttp && url.protocol === 'http:');
    if (!validProtocol || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password || url.search || url.hash || url.pathname !== '/') errors.push('BETTER_AUTH_URL');
  } catch { errors.push('BETTER_AUTH_URL'); }
  try {
    const db = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || !db.username || !db.password || !db.pathname.slice(1)) errors.push('DATABASE_URL');
  } catch { errors.push('DATABASE_URL'); }
  const allowNoSmtp = env.ALLOW_NO_SMTP === 'true';
  const allowLocalStorage = env.ALLOW_LOCAL_STORAGE === 'true';
  if (!allowNoSmtp) {
    for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM']) {
      if (!env[key]?.trim()) errors.push(key);
    }
    const port = Number(env.SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('SMTP_PORT');
  }
  if (env.STORAGE_PROVIDER === 's3') {
    for (const key of ['STORAGE_S3_BUCKET', 'STORAGE_S3_REGION']) {
      if (!env[key]?.trim()) errors.push(key);
    }
    if (env.STORAGE_S3_ENDPOINT) {
      try { if (new URL(env.STORAGE_S3_ENDPOINT).protocol !== 'https:') errors.push('STORAGE_S3_ENDPOINT'); }
      catch { errors.push('STORAGE_S3_ENDPOINT'); }
    }
  } else if (!(env.STORAGE_PROVIDER === 'local' && allowLocalStorage)) {
    errors.push('STORAGE_PROVIDER');
  }
  const sla = Number(env.PAYMENT_REVIEW_SLA_HOURS || 24);
  if (!Number.isFinite(sla) || sla <= 0 || sla > 720) errors.push('PAYMENT_REVIEW_SLA_HOURS');
  if (env.PUBLIC_RENTAL_OPEN === 'true' && !getServiceInfo(env).ready) errors.push('public service contact/payment/policies');
  if (errors.length) throw new Error(`Production configuration is incomplete: ${[...new Set(errors)].join(', ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { validateProductionEnvironment({ ...process.env, NODE_ENV: 'production' }); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
