const VISITOR_KEY = 'venueconnect:traffic:visitor';
const SESSION_KEY = 'venueconnect:traffic:session';
const SESSION_TIMEOUT = 30 * 60 * 1000;
const VISITOR_LIFETIME = 90 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function publicTrafficPath(pathname) {
  if (typeof pathname !== 'string') return null;
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (['/', '/gedung', '/jadwal', '/prosedur', '/bantuan'].includes(path)) return path;
  if (/^\/gedung\/[a-z0-9-]+$/i.test(path)) return '/gedung/[slug]';
  return null;
}

function readStored(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}

// Kept outside React: Strict Mode remounts cannot create a second event for the
// same navigation. A full document refresh creates a fresh tracker/event ID.
export function createNavigationTracker({ storage, send, uuid, now = Date.now }) {
  let lastPathname = null;
  return async (pathname) => {
    const navigationPath = typeof pathname === 'string' ? pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/' : null;
    if (!navigationPath || navigationPath === lastPathname) return;
    lastPathname = navigationPath;
    const path = publicTrafficPath(navigationPath);
    if (!path) return;
    try {
      if (storage.getItem('venueconnect:traffic:opt-out') === '1') return;
      const timestamp = now();
      let visitor = readStored(storage, VISITOR_KEY);
      let session = readStored(storage, SESSION_KEY);
      if (!UUID.test(visitor?.id || '') || !Number.isFinite(visitor?.createdAt)
        || timestamp < visitor.createdAt || timestamp - visitor.createdAt >= VISITOR_LIFETIME) {
        visitor = { id: uuid(), createdAt: timestamp };
        session = null;
      }
      if (!UUID.test(session?.id || '') || session.visitorId !== visitor.id || !Number.isFinite(session?.lastSeen)
        || timestamp < session.lastSeen || timestamp - session.lastSeen >= SESSION_TIMEOUT) {
        session = { id: uuid(), visitorId: visitor.id, lastSeen: timestamp };
      }
      session.lastSeen = timestamp;
      // If storage is blocked, skip measurement rather than inflate visitor counts.
      storage.setItem(VISITOR_KEY, JSON.stringify(visitor));
      storage.setItem(SESSION_KEY, JSON.stringify(session));
      await send({ eventId: uuid(), visitorId: visitor.id, sessionId: session.id, path });
    } catch {
      // Analytics is optional and must never interfere with the public application.
    }
  };
}

export async function sendPageview(event, fetcher = fetch) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetcher('/api/v1/analytics/pageviews', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event), keepalive: true, credentials: 'omit',
        signal: AbortSignal.timeout(5000)
      });
      if (response.ok || response.status < 500) return;
    } catch { /* A bounded retry uses the same event ID for server deduplication. */ }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 750));
  }
}
