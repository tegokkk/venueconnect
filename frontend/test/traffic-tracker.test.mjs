import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createNavigationTracker, publicTrafficPath, sendPageview } from '../src/lib/traffic-tracker.mjs';

function fixture() {
  const values = new Map();
  const events = [];
  let timestamp = 1_800_000_000_000;
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const options = { storage, uuid: randomUUID, now: () => timestamp, send: async (event) => { events.push(event); } };
  return { events, storage, tracker: createNavigationTracker(options), newDocument: () => createNavigationTracker(options), advance: (ms) => { timestamp += ms; } };
}

test('normalizes public paths, removes query/hash, excludes private and unknown routes', () => {
  assert.equal(publicTrafficPath('/gedung/?token=secret#detail'), '/gedung');
  assert.equal(publicTrafficPath('/gedung/gsg'), '/gedung/[slug]');
  for (const path of ['/admin', '/admin/traffic', '/akun', '/dashboard', '/api/health', '/jadwal/demo', '/masuk', '/unknown']) assert.equal(publicTrafficPath(path), null);
});

test('rerenders and filter changes do not duplicate; revisit and refresh are real pageviews', async () => {
  const f = fixture();
  await f.tracker('/'); await f.tracker('/');
  await f.tracker('/gedung?purpose=rental'); await f.tracker('/gedung?purpose=internal');
  await f.tracker('/admin'); await f.tracker('/gedung');
  await f.newDocument()('/gedung');
  assert.equal(f.events.length, 4);
  assert.equal(new Set(f.events.map((event) => event.eventId)).size, 4);
  assert.equal(new Set(f.events.map((event) => event.visitorId)).size, 1);
  assert.equal(new Set(f.events.map((event) => event.sessionId)).size, 1);
});

test('different building routes count separate views but share an anonymized path', async () => {
  const f = fixture(); await f.tracker('/gedung/gsg'); await f.tracker('/gedung/sakura');
  assert.equal(f.events.length, 2);
  assert.deepEqual(f.events.map((e) => e.path), ['/gedung/[slug]', '/gedung/[slug]']);
});

test('session expires after 30 minutes; browser ID expires after 90 days', async () => {
  const f = fixture(); await f.tracker('/');
  f.advance(30 * 60 * 1000); await f.tracker('/jadwal');
  assert.notEqual(f.events[0].sessionId, f.events[1].sessionId);
  assert.equal(f.events[0].visitorId, f.events[1].visitorId);
  f.advance(90 * 86_400_000); await f.tracker('/');
  assert.notEqual(f.events[1].visitorId, f.events[2].visitorId);
});

test('opt-out, unavailable storage and failed tracking do not disrupt navigation', async () => {
  const f = fixture(); f.storage.setItem('venueconnect:traffic:opt-out', '1'); await f.tracker('/');
  assert.equal(f.events.length, 0);
  await createNavigationTracker({ storage: { getItem() { throw new Error('blocked'); } }, uuid: randomUUID, send() { throw new Error('must not run'); } })('/');
  await createNavigationTracker({ storage: { getItem: () => null, setItem() {} }, uuid: randomUUID, send() { throw new Error('network'); } })('/');
});

test('transient retries preserve event ID; rate limits are not retried', async () => {
  const payloads = [];
  const event = { eventId: randomUUID() };
  await sendPageview(event, async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return { ok: payloads.length > 1, status: payloads.length > 1 ? 204 : 503 };
  });
  assert.deepEqual(payloads, [event, event]);
  let calls = 0;
  await sendPageview(event, async () => { calls += 1; return { ok: false, status: 429 }; });
  assert.equal(calls, 1);
});
