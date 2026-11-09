import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parsePageview, parseTrafficRange, changePercent, ignoredTrafficRequest, readPageviewBody } from '../src/server/analytics/traffic.js';

const event = () => ({ eventId: randomUUID(), visitorId: randomUUID(), sessionId: randomUUID(), path: '/' });

test('accepts only public page templates and anonymous event fields', () => {
  assert.equal(parsePageview(event()).path, '/');
  for (const path of ['/admin', '/api/health', '/gedung?token=secret', '/gedung/private-slug', '/akun', '__proto__']) {
    assert.throws(() => parsePageview({ ...event(), path }));
  }
  assert.throws(() => parsePageview({ ...event(), email: 'private@example.org' }));
  assert.throws(() => parsePageview({ ...event(), visitorId: 'not-a-uuid' }));
});

test('periods use Jakarta date across the UTC day boundary', () => {
  const now = new Date('2026-11-08T18:00:00Z');
  const range = parseTrafficRange(new URLSearchParams('period=7d'), now);
  assert.equal(range.startDate, '2026-11-03');
  assert.equal(range.endDate, '2026-11-09');
  assert.equal(range.days, 7);
  assert.equal(parseTrafficRange(new URLSearchParams('period=today'), now).startDate, '2026-11-09');
});

test('rejects invalid, future, inverted and unbounded date ranges', () => {
  for (const query of ['period=invalid', 'period=custom&startDate=2026-02-30&endDate=2026-03-01',
    'period=custom&startDate=2026-11-10&endDate=2026-11-09', 'period=custom&startDate=2026-11-09&endDate=2026-11-10',
    'period=custom&startDate=2020-01-01&endDate=2026-11-09', 'period=custom']) {
    assert.throws(() => parseTrafficRange(new URLSearchParams(query), new Date('2026-11-09T05:00:00Z')));
  }
});

test('zero baselines do not produce misleading infinite percentages', () => {
  assert.equal(changePercent(1, 0), null);
  assert.equal(changePercent(0, 0), 0);
  assert.equal(changePercent(15, 10), 50);
  assert.equal(changePercent(5, 10), -50);
});

test('test traffic and recognizable automated user agents are excluded', () => {
  assert.equal(ignoredTrafficRequest(new Request('http://localhost', { headers: { 'x-analytics-test': '1' } })), true);
  assert.equal(ignoredTrafficRequest(new Request('http://localhost', { headers: { 'user-agent': 'Googlebot/2.1' } })), true);
  assert.equal(ignoredTrafficRequest(new Request('http://localhost', { headers: { 'user-agent': 'Mozilla/5.0' } })), false);
});

test('body parser enforces actual size even without Content-Length', async () => {
  const request = (body, type = 'application/json') => new Request('http://localhost', { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await readPageviewBody(request(JSON.stringify(event())))).path, '/');
  await assert.rejects(readPageviewBody(request('x'.repeat(1025))));
  await assert.rejects(readPageviewBody(request('{}', 'text/plain')));
  await assert.rejects(readPageviewBody(request('{')));
});
