import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'node:http';
import { mkdir } from 'node:fs/promises';
import { Client } from 'pg';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
const schema = `traffic_verify_${randomBytes(6).toString('hex')}`;
const dbUrl = new URL(process.env.DATABASE_URL);
const testUrl = new URL(dbUrl);
testUrl.searchParams.set('schema', schema);
const adminDb = new Client({ connectionString: dbUrl.toString() });
const root = fileURLToPath(new URL('..', import.meta.url));
let prisma;
let server;
let browser;
await adminDb.connect();
try {
  await adminDb.query(`CREATE SCHEMA "${schema}"`);
  const migration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    cwd: root, env: { ...process.env, DATABASE_URL: testUrl.toString() }, encoding: 'utf8', timeout: 180_000, windowsHide: true
  });
  if (migration.status !== 0) throw new Error(`Isolated migration failed: ${migration.stderr}`);
  console.log('PASS: all migrations applied to a new isolated schema');
  process.env.DATABASE_URL = testUrl.toString();
  process.env.NODE_ENV = 'test';
  process.env.BETTER_AUTH_URL = 'http://localhost:3000';
  ({ prisma } = await import('../src/server/db/prisma.js'));
  process.env.NODE_ENV = 'development';
  const { createTrafficService } = await import('../src/server/services/traffic.service.js');
  const service = createTrafficService(prisma);
  const post = (await import('../src/app/api/v1/analytics/pageviews/route.js')).POST;
  const get = (await import('../src/app/api/v1/admin/traffic/route.js')).GET;
  const now = new Date('2026-11-09T05:00:00Z');
  const params = (q = 'period=7d') => new URLSearchParams(q);
  let report = await service.report(params(), now);
  assert.equal(report.current, null);
  assert.equal(report.activatedAt, null);
  assert.ok(report.trend.every((point) => point.pageviews === null));
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const event = (path = '/') => ({ eventId: randomUUID(), visitorId, sessionId, path });
  const first = event();
  await Promise.all(Array.from({ length: 6 }, () => service.record(first, new Date('2026-11-08T16:55:00Z'))));
  await service.record(event('/gedung'), new Date('2026-11-08T17:05:00Z'));
  await service.record({ ...event('/gedung'), visitorId: randomUUID(), sessionId: randomUUID() }, new Date('2026-11-09T04:00:00Z'));
  report = await service.report(params(), now);
  assert.equal(report.current.pageviews, 3);
  assert.equal(report.current.sessions, 2);
  assert.equal(report.current.visitors, 2);
  assert.equal(report.coverage, 'partial');
  assert.equal(report.comparisonAvailable, false);
  assert.equal(report.trend.find((p) => p.label.startsWith('2026-11-08')).pageviews, 1);
  assert.equal(report.trend.find((p) => p.label.startsWith('2026-11-09')).pageviews, 2);
  assert.equal(report.trend[0].pageviews, null);
  assert.equal(report.pages[0].path, '/gedung');
  assert.equal(report.pages[0].percentage, 66.7);
  assert.equal((await service.report(params('period=today'), now)).current.pageviews, 2);
  assert.equal((await service.report(params('period=custom&startDate=2026-11-01&endDate=2026-11-02'), now)).current, null);
  console.log('PASS: concurrent dedupe, persistence, unique counts, WIB boundaries, ranking, pre-activation coverage');

  await prisma.$executeRaw`UPDATE "WebsiteTrafficState" SET "activatedAt" = ${new Date('2026-09-01T00:00:00Z')} WHERE id = 1`;
  report = await service.report(params(), now);
  assert.equal(report.comparisonAvailable, true);
  assert.equal(report.changes.pageviews, null);
  await service.record({ ...event(), sessionId: randomUUID() }, new Date('2026-10-27T01:00:00Z'));
  report = await service.report(params(), now);
  assert.equal(report.previous.pageviews, 1);
  assert.equal(report.changes.pageviews, 200);
  assert.equal(new Date(report.range.end) - new Date(report.range.start), new Date(report.range.previousEnd) - new Date(report.range.previousStart));
  console.log('PASS: equal-duration comparisons, zero baseline, historical/custom periods');

  const user = async (name, role) => prisma.user.create({ data: {
    email: `${randomUUID()}@example.invalid`, name, userType: 'INTERNAL', emailVerified: true,
    operatorUnit: role === 'ADMIN' ? 'SUBBAGIAN_RUMAH_TANGGA' : null,
    roles: { create: { role: { connectOrCreate: { where: { name: role }, create: { name: role } } } } }
  } });
  const admin = await user('Admin Uji Trafik', 'ADMIN');
  const member = await user('Member Uji Trafik', 'MEMBER');
  const request = (id) => new Request('http://localhost:3000/api/v1/admin/traffic?period=7d', { headers: id ? { 'x-user-id': id } : {} });
  assert.equal((await get(request())).status, 401);
  assert.equal((await get(request(member.id))).status, 403);
  assert.equal((await get(request(admin.id))).status, 200);
  const makePost = (body, headers = {}) => new Request('http://localhost:3000/api/v1/analytics/pageviews', {
    method: 'POST', headers: { origin: 'http://localhost:3000', 'content-type': 'application/json', ...headers }, body: JSON.stringify(body)
  });
  assert.equal((await post(makePost(event(), { origin: 'https://invalid.example' }))).status, 403);
  assert.equal((await post(makePost({ ...event(), path: '/admin' }))).status, 400);
  assert.equal((await post(makePost({ ...event(), token: 'secret' }))).status, 400);
  let count = await prisma.websitePageView.count();
  assert.equal((await post(makePost(event(), { 'x-analytics-test': '1' }))).status, 204);
  assert.equal((await post(makePost(event(), { 'user-agent': 'Googlebot/2.1' }))).status, 204);
  assert.equal(await prisma.websitePageView.count(), count);
  const realEvent = event('/bantuan');
  assert.equal((await post(makePost(realEvent))).status, 204);
  assert.equal((await post(makePost(realEvent))).status, 204);
  assert.equal(await prisma.websitePageView.count(), count + 1);
  console.log('PASS: actual route handlers enforce admin role, origin, input limits and exclusions');

  const limiterVisitor = randomUUID();
  await prisma.websitePageView.createMany({ data: Array.from({ length: 120 }, () => ({ ...event(), visitorId: limiterVisitor })) });
  assert.equal((await post(makePost({ ...event(), visitorId: limiterVisitor }))).status, 429);
  console.log('PASS: shared database rate limit');

  if (process.env.TRAFFIC_PLAYWRIGHT_MODULE) {
    // Existing frontend runs unchanged; browser API requests are forwarded to
    // real route handlers connected exclusively to this disposable test schema.
    const routes = {
      'GET /api/v1/admin/traffic': get,
      'POST /api/v1/analytics/pageviews': post,
      'GET /api/v1/me': (await import('../src/app/api/v1/me/route.js')).GET,
      'GET /api/v1/admin/bookings/summary': (await import('../src/app/api/v1/admin/bookings/summary/route.js')).GET,
      'GET /api/v1/admin/bookings': (await import('../src/app/api/v1/admin/bookings/route.js')).GET,
      'GET /api/v1/admin/buildings': (await import('../src/app/api/v1/admin/buildings/route.js')).GET,
      'GET /api/v1/buildings': (await import('../src/app/api/v1/buildings/route.js')).GET,
      'GET /api/v1/notifications': (await import('../src/app/api/v1/notifications/route.js')).GET
    };
    server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://localhost:3000');
        const handler = routes[`${req.method} ${url.pathname}`];
        if (!handler) { res.writeHead(404); res.end(); return; }
        const chunks = []; for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const response = await handler(new Request(url, { method: req.method, headers: req.headers, ...(body.length ? { body, duplex: 'half' } : {}) }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch { res.writeHead(500); res.end('Test harness error'); }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { chromium } = await import(pathToFileURL(process.env.TRAFFIC_PLAYWRIGHT_MODULE).href);
    browser = await chromium.launch({ headless: true, ...(process.env.TRAFFIC_BROWSER_EXECUTABLE ? { executablePath: process.env.TRAFFIC_BROWSER_EXECUTABLE } : {}) });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      // Exercise real human tracking only in the isolated DB; automated clients
      // are intentionally excluded by the production collector.
      userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`
    });
    await context.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await context.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({ url: `http://127.0.0.1:${server.address().port}${url.pathname}${url.search}`, headers: { ...route.request().headers(), 'x-user-id': admin.id } });
      await route.fulfill({ response });
    });
    const page = await context.newPage();
    const pageErrors = [];
    const trackingResponses = [];
    page.on('response', (response) => { if (response.url().includes('/analytics/pageviews')) trackingResponses.push(response.status()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    count = await prisma.websitePageView.count();
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 120_000 });
    const waitCount = async (expected) => {
      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline && await prisma.websitePageView.count() !== expected) await new Promise((resolve) => setTimeout(resolve, 100));
      assert.equal(await prisma.websitePageView.count(), expected, `Tracking responses=${trackingResponses.join(',')}; page errors=${pageErrors.join(';')}`);
    };
    await waitCount(count + 1);
    await page.reload({ waitUntil: 'networkidle' }); await waitCount(count + 2);
    await page.locator('a[href="/prosedur"]').first().click(); await page.waitForURL('**/prosedur'); await waitCount(count + 3);
    await page.goto('http://localhost:3000/admin/trafik', { waitUntil: 'networkidle', timeout: 120_000 });
    const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Trafik Website', exact: true }) });
    await panel.getByText('Halaman paling sering dikunjungi').waitFor({ timeout: 30_000 });
    assert.equal(await prisma.websitePageView.count(), count + 3);
    await panel.getByLabel('Periode', { exact: true }).selectOption('today');
    await panel.getByText('Tren kunjungan per jam').waitFor();
    await panel.getByLabel('Periode', { exact: true }).selectOption('30d');
    await panel.getByText('Tren kunjungan harian').waitFor();
    await panel.getByLabel('Periode', { exact: true }).selectOption('custom');
    await panel.getByLabel('Dari tanggal').fill('2026-08-01');
    await panel.getByLabel('Sampai tanggal').fill('2026-08-02');
    await panel.getByRole('button', { name: 'Terapkan' }).click();
    await panel.getByText('Belum ada data tercatat untuk periode ini.').waitFor();
    await panel.getByLabel('Periode', { exact: true }).selectOption('7d');
    await panel.getByText('Halaman paling sering dikunjungi').waitFor();
    await panel.getByText('Lihat tabel data grafik').click();
    assert.ok(await panel.getByRole('region', { name: 'Data grafik trafik' }).isVisible());
    const outputDir = fileURLToPath(new URL('../../artifacts/traffic-verification/', import.meta.url));
    await mkdir(outputDir, { recursive: true });
    await panel.screenshot({ path: `${outputDir}/desktop.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await panel.scrollIntoViewIfNeeded();
    assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await panel.screenshot({ path: `${outputDir}/mobile.png` });
    await page.route('**/api/v1/admin/traffic?**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Isolated error-state test' } }) }));
    await panel.getByRole('button', { name: 'Perbarui' }).click();
    await panel.getByText('Data trafik gagal dimuat.').waitFor();
    await page.unroute('**/api/v1/admin/traffic?**');
    await panel.getByRole('button', { name: 'Coba lagi' }).click();
    await panel.getByText('Halaman paling sering dikunjungi').waitFor();
    assert.deepEqual(pageErrors, []);
    console.log('PASS: browser → real handlers → isolated DB → dashboard; refresh, SPA navigation, admin exclusion, all filters, mobile, error/retry');
    console.log(`Screenshots: ${outputDir}`);
  }
} finally {
  await browser?.close();
  if (server) await new Promise((resolve) => server.close(resolve));
  await prisma?.$disconnect();
  if (/^traffic_verify_[0-9a-f]{12}$/.test(schema)) await adminDb.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await adminDb.end();
  console.log('Isolated test schema removed; production traffic untouched.');
}
