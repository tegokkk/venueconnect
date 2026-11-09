import { ValidationError } from '../errors/index.js';

export const PUBLIC_PAGES = {
  '/': 'Beranda',
  '/gedung': 'Katalog gedung',
  '/gedung/[slug]': 'Detail gedung',
  '/jadwal': 'Jadwal ketersediaan',
  '/prosedur': 'Prosedur layanan',
  '/bantuan': 'Pusat bantuan'
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DAY_MS = 86_400_000;

export function parsePageview(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((key) => !['eventId', 'visitorId', 'sessionId', 'path'].includes(key))
    || !['eventId', 'visitorId', 'sessionId'].every((key) => typeof body[key] === 'string' && UUID.test(body[key]))
    || typeof body.path !== 'string' || !Object.hasOwn(PUBLIC_PAGES, body.path)) {
    throw new ValidationError('Payload kunjungan tidak valid.');
  }
  return { eventId: body.eventId, visitorId: body.visitorId, sessionId: body.sessionId, path: body.path };
}

export function dateInZone(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function shiftDate(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function validDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && Number.isFinite(Date.parse(`${date}T00:00:00Z`))
    && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}

export function parseTrafficRange(params, now = new Date(), timeZone = 'Asia/Jakarta') {
  const today = dateInZone(now, timeZone);
  const period = params.get('period') || '7d';
  if (!['today', '7d', '30d', 'custom'].includes(period)) throw new ValidationError('Periode trafik tidak valid.');
  const endDate = period === 'custom' ? params.get('endDate') : today;
  const startDate = period === 'custom' ? params.get('startDate') : shiftDate(today, period === '30d' ? -29 : period === '7d' ? -6 : 0);
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate || endDate > today) {
    throw new ValidationError('Gunakan rentang tanggal yang valid hingga hari ini.');
  }
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / DAY_MS) + 1;
  if (days > 90) throw new ValidationError('Rentang trafik maksimal 90 hari.');
  return { period, startDate, endDate, days, timeZone, today };
}

export function changePercent(current, previous) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round((current - previous) / previous * 1000) / 10;
}

export function ignoredTrafficRequest(request) {
  return request.headers.get('x-analytics-test') === '1'
    || /bot\b|crawler|spider|headless|playwright|puppeteer|lighthouse/i.test(request.headers.get('user-agent') || '');
}

export async function readPageviewBody(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new ValidationError('Content-Type harus application/json.');
  }
  if (Number(request.headers.get('content-length')) > 1024) throw new ValidationError('Payload terlalu besar.');
  const reader = request.body?.getReader();
  if (!reader) throw new ValidationError('Payload kosong.');
  let text = '';
  let size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024) {
        await reader.cancel();
        throw new ValidationError('Payload terlalu besar.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return parsePageview(JSON.parse(text));
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw new ValidationError('Payload kunjungan harus berupa JSON yang valid.');
  } finally {
    reader.releaseLock();
  }
}
