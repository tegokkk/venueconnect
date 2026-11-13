import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

// Regression suite for role flows; all fixtures live in an isolated schema.
if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
const source = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(source.hostname)) throw new Error('Role audit requires a local database');
const schema = `codex_roles_${randomBytes(6).toString('hex')}`;
const isolated = new URL(source);
isolated.searchParams.set('schema', schema);
const directory = await mkdtemp(path.join(os.tmpdir(), 'venueconnect-roles-'));
const db = new Client({ connectionString: source.toString() });
const checks = [];
const findings = [];
let prisma;
await db.connect();
try {
  await db.query(`CREATE SCHEMA "${schema}"`);
  const migrated = spawnSync(process.execPath, [fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)), 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, DATABASE_URL: isolated.toString() }, encoding: 'utf8', timeout: 180_000, windowsHide: true
  });
  assert.equal(migrated.status, 0, 'isolated migrations');
  process.env.DATABASE_URL = isolated.toString();
  process.env.STORAGE_PROVIDER = 'local';
  process.env.STORAGE_LOCAL_PATH = directory;
  process.env.PUBLIC_RENTAL_OPEN = 'true';
  process.env.NODE_ENV = 'test';
  ({ prisma } = await import('../src/server/db/prisma.js'));
  process.env.NODE_ENV = 'development';
  const { bookingService } = await import('../src/server/services/booking.service.js');
  const { loginDestination, canAccessOperatorPath } = await import('../../frontend/src/lib/auth-navigation.mjs');
  const roleNames = ['MEMBER', 'ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'];
  const roles = Object.fromEntries(await Promise.all(roleNames.map(async (name) => [name, await prisma.role.create({ data: { name } })])));
  async function user(label, category, names = ['MEMBER']) {
    return prisma.user.create({ data: {
      name: `Audit ${label}`, email: `${label}@${category === 'UMUM' ? 'example.org' : 'polinela.ac.id'}`, emailVerified: true,
      userType: category === 'UMUM' ? 'EXTERNAL' : 'INTERNAL', accountCategory: category,
      operatorUnit: names.includes('ADMIN') ? 'SUBBAGIAN_RUMAH_TANGGA' : null,
      roles: { create: names.map((name) => ({ roleId: roles[name].id })) }
    } });
  }
  const student = await user('student', 'MAHASISWA');
  const staff = await user('staff', 'DOSEN_PEGAWAI');
  const external = await user('public', 'UMUM', []);
  const admin = await user('admin', 'DOSEN_PEGAWAI', ['ADMIN']);
  const approverA = await user('approver-a', 'DOSEN_PEGAWAI', ['APPROVER']);
  const approverB = await user('approver-b', 'DOSEN_PEGAWAI', ['APPROVER']);
  const officerA = await user('officer-a', 'DOSEN_PEGAWAI', ['BUILDING_OFFICER']);
  const officerB = await user('officer-b', 'DOSEN_PEGAWAI', ['BUILDING_OFFICER']);
  const verifier = await user('verifier', 'DOSEN_PEGAWAI', ['PAYMENT_VERIFIER']);
  const buildings = [];
  for (const tag of ['a', 'b']) {
    const building = await prisma.building.create({ data: { slug: `audit-${tag}`, name: `Audit Building ${tag}`, capacity: 100, isActive: true, internalLoanEnabled: true, publicRentalEnabled: true } });
    buildings.push(building);
    await prisma.buildingRate.create({ data: { buildingId: building.id, name: 'Audit rate', audienceType: 'EXTERNAL', amount: '100000', currency: 'IDR', unit: 'event', isBookable: true, maxDurationMinutes: 180, validFrom: new Date(Date.now() - 86_400_000) } });
  }
  for (const [actor, building, role] of [[approverA, buildings[0], 'APPROVER'], [approverB, buildings[1], 'APPROVER'], [officerA, buildings[0], 'BUILDING_OFFICER'], [officerB, buildings[1], 'BUILDING_OFFICER']]) {
    await prisma.buildingAssignment.create({ data: { userId: actor.id, buildingId: building.id, role } });
  }
  async function call(route, actor, { method = 'GET', body, params = {}, query = '' } = {}) {
    const handler = await import(new URL(`../src/app/api/v1/${route}/route.js`, import.meta.url));
    const concrete = route.replace(/\[([^\]]+)\]/g, (_, name) => params[name]);
    const req = new Request(`http://localhost/api/v1/${concrete}${query}`, {
      method, headers: { ...(actor ? { 'x-user-id': actor.id } : {}), ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) },
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body)
    });
    const response = await handler[method](req, { params: Promise.resolve(params) });
    const json = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
    return { status: response.status, json };
  }
  async function expect(label, expected, promise) {
    const result = await promise;
    assert.equal(result.status, expected, `${label}: ${JSON.stringify(result.json)}`);
    checks.push(label);
    return result.json?.data;
  }
  const change = (route, actor, id, body, method = 'POST') => call(route, actor, { method, params: { id }, body });
  const review = (id, action) => change('admin/bookings/[id]/review', admin, id, { action, note: 'Audit role terisolasi' });
  let offset = 0;
  async function booking(actor, category, building = buildings[0]) {
    const startsAt = new Date(Date.now() + (7 + offset++) * 86_400_000).toISOString();
    const endsAt = new Date(Date.parse(startsAt) + 2 * 3_600_000).toISOString();
    const body = { buildingId: building.id, bookingType: category === 'UMUM' ? 'RENTAL' : 'INTERNAL', applicantCategory: category,
      phone: '081234567890', eventName: `Audit ${category} ${offset}`, startsAt, endsAt, attendeeCount: 20, requestKey: randomUUID() };
    if (category === 'UMUM') {
      const quote = await bookingService.getRentalQuote(building.id, startsAt, endsAt);
      body.rateConfirmation = { id: quote.id, amount: quote.amount, updatedAt: quote.updatedAt };
    }
    return expect(`create ${category}`, 201, call('bookings', actor, { method: 'POST', body }));
  }
  const pdf = () => {
    const form = new FormData();
    form.append('file', new File(['%PDF-1.4\nAUDIT ONLY\n%%EOF'], 'audit.pdf', { type: 'application/pdf' }));
    return form;
  };
  async function handoverAndComplete(row) {
    await expect('cannot close without handover', 409, change('bookings/[id]/complete', admin, row.id, {}));
    await expect('wrong building officer cannot hand over', 403, change('bookings/[id]/handover', officerB, row.id, {}));
    await expect('pure ADMIN cannot act as officer', 403, change('bookings/[id]/handover', admin, row.id, {}));
    await expect('assigned officer handover', 201, change('bookings/[id]/handover', officerA, row.id, { conditionBefore: 'Audit baik' }));
    await expect('cannot close while keys outstanding', 409, change('bookings/[id]/complete', admin, row.id, {}));
    await expect('assigned officer return', 200, change('bookings/[id]/handover', officerA, row.id, { conditionAfter: 'Audit baik' }, 'PATCH'));
    await expect('officer cannot ADMIN-complete', 403, change('bookings/[id]/complete', officerA, row.id, {}));
    await expect('cannot close future activity even after key return', 409, change('bookings/[id]/complete', admin, row.id, {}));
    const futureDetail = await expect('future detail', 200, call('admin/bookings/[id]', admin, { params: { id: row.id } }));
    assert.equal(futureDetail.capabilities.canComplete, false);
    // Advance the isolated fixture's event clock without changing real bookings.
    const past = new Date(Date.now() - (offset + 3) * 86_400_000);
    await prisma.booking.update({ where: { id: row.id }, data: { startsAt: past, endsAt: new Date(past.getTime() + 3_600_000) } });
    const completed = await expect('ADMIN closes returned usage', 200, change('bookings/[id]/complete', admin, row.id, {}));
    assert.equal(completed.status, 'COMPLETED');
  }
  const studentBooking = await booking(student, 'MAHASISWA');
  await expect('guest cannot read private bookings', 401, call('bookings', null));
  await expect('guest cannot read operator queue', 401, call('admin/bookings', null));
  await expect('public cannot claim student category', 400, call('bookings', external, { method: 'POST', body: {
    phone: '081234567890', buildingId: buildings[0].id, bookingType: 'INTERNAL', applicantCategory: 'MAHASISWA', eventName: 'Audit invalid category',
    startsAt: studentBooking.startsAt, endsAt: studentBooking.endsAt, attendeeCount: 20
  } }));
  assert.equal(studentBooking.status, 'DRAFT');
  await expect('student cannot submit without proposal', 400, change('bookings/[id]/submit', student, studentBooking.id, {}));
  await expect('student uploads private proposal', 201, change('bookings/[id]/documents', student, studentBooking.id, pdf()));
  await expect('student submits', 200, change('bookings/[id]/submit', student, studentBooking.id, {}));
  await expect('ADMIN starts student review', 200, review(studentBooking.id, 'START_REVIEW'));
  await expect('ADMIN requests student revision', 200, review(studentBooking.id, 'REQUEST_REVISION'));
  await expect('student replaces proposal', 201, change('bookings/[id]/documents', student, studentBooking.id, pdf()));
  await expect('student resubmits revision', 200, change('bookings/[id]/revise', student, studentBooking.id, { note: 'Audit revisi' }));
  await expect('ADMIN reviews revised application', 200, review(studentBooking.id, 'START_REVIEW'));
  assert.equal((await expect('ADMIN confirms student directly', 200, review(studentBooking.id, 'CONFIRM_STUDENT'))).status, 'CONFIRMED');
  await handoverAndComplete(studentBooking);

  const staffBooking = await booking(staff, 'DOSEN_PEGAWAI');
  assert.equal(staffBooking.status, 'SUBMITTED');
  await expect('ADMIN reviews staff', 200, review(staffBooking.id, 'START_REVIEW'));
  await expect('ADMIN forwards staff', 200, review(staffBooking.id, 'FORWARD'));
  await expect('wrong approver building denied', 403, change('bookings/[id]/approve', approverB, staffBooking.id, {}));
  const scopedQueue = await expect('approver assigned queue', 200, call('approvals', approverA));
  assert.ok(scopedQueue.some((item) => item.booking.id === staffBooking.id));
  assert.equal((await expect('assigned approver confirms staff', 200, change('bookings/[id]/approve', approverA, staffBooking.id, {}))).status, 'CONFIRMED');
  await handoverAndComplete(staffBooking);

  const rental = await booking(external, 'UMUM');
  await expect('ADMIN reviews rental', 200, review(rental.id, 'START_REVIEW'));
  await expect('ADMIN forwards rental', 200, review(rental.id, 'FORWARD'));
  assert.equal((await expect('approver requests rental payment', 200, change('bookings/[id]/approve', approverA, rental.id, { paymentTtlHours: 24 }))).status, 'AWAITING_PAYMENT');
  const payment = await expect('public records own transfer', 201, change('bookings/[id]/payments', external, rental.id, { reference: 'AUDIT-TRANSFER' }));
  await expect('public uploads proof', 201, change('payments/[id]/proof', external, payment.id, pdf()));
  await expect('pure ADMIN cannot verify payment', 403, change('payments/[id]/verify', admin, payment.id, {}));
  await expect('payment verifier verifies', 200, change('payments/[id]/verify', verifier, payment.id, {}));
  await expect('ADMIN cannot download private payment proof', 404, call('payments/[id]/proof', admin, { params: { id: payment.id } }));
  await expect('verifier can download payment proof', 200, call('payments/[id]/proof', verifier, { params: { id: payment.id } }));
  assert.equal((await prisma.booking.findUnique({ where: { id: rental.id } })).status, 'CONFIRMED');
  await handoverAndComplete(rental);

  const studentB = await booking(student, 'MAHASISWA', buildings[1]);
  const document = await expect('proposal building B', 201, change('bookings/[id]/documents', student, studentB.id, pdf()));
  await expect('draft proposal remains private from assigned approver', 404, call('bookings/[id]/documents/[documentId]', approverB, { params: { id: studentB.id, documentId: document.id } }));
  await expect('owner can read own draft proposal', 200, call('bookings/[id]/documents/[documentId]', student, { params: { id: studentB.id, documentId: document.id } }));
  await expect('submit building B', 200, change('bookings/[id]/submit', student, studentB.id, {}));
  await expect('other requester cannot read booking', 404, call('bookings/[id]', external, { params: { id: studentB.id } }));
  await expect('requester cannot read operator list', 403, call('admin/bookings', student));
  await expect('officer cannot read identity queue', 403, call('admin/identity-verifications', officerA));
  await expect('verifier cannot perform ADMIN review', 403, change('admin/bookings/[id]/review', verifier, studentB.id, { action: 'START_REVIEW' }));
  await expect('review student B', 200, review(studentB.id, 'START_REVIEW'));
  await expect('confirm student B', 200, review(studentB.id, 'CONFIRM_STUDENT'));
  const observe = (id, failed, detail) => { if (failed) findings.push({ id, detail }); else checks.push(id); };
  const foreignList = await call('admin/bookings', officerA, { query: '?statusGroup=ALL' });
  observe('ROLE-01', foreignList.json?.data?.some((item) => item.id === studentB.id), `officer A sees booking B in list: HTTP ${foreignList.status}`);
  assert.equal(foreignList.status, 200);
  const hostileFilter = await call('admin/bookings', officerA, { query: `?buildingId=${buildings[1].id}&statusGroup=ALL` });
  assert.equal(hostileFilter.json.meta.total, 0, 'client filter cannot widen assignment scope');
  const foreignDetail = await call('admin/bookings/[id]', officerA, { params: { id: studentB.id } });
  assert.equal(foreignDetail.status, 404);
  await expect('assigned officer B reads own building', 200, call('admin/bookings/[id]', officerB, { params: { id: studentB.id } }));
  observe('ROLE-01-detail', foreignDetail.status === 200 && Boolean(foreignDetail.json?.data?.requester?.email), `officer A reads requester B: HTTP ${foreignDetail.status}`);
  const foreignDocument = await call('bookings/[id]/documents/[documentId]', approverA, { params: { id: studentB.id, documentId: document.id } });
  assert.equal(foreignDocument.status, 404);
  observe('ROLE-02', foreignDocument.status === 200, `approver A downloads proposal B: HTTP ${foreignDocument.status}`);
  const summary = await call('admin/bookings/summary', officerA);
  observe('ROLE-01-summary', summary.json?.data?.attentionBookings?.some((item) => item.id === studentB.id), `officer A summary includes booking B: HTTP ${summary.status}`);
  assert.equal(summary.status, 200);
  assert.ok(!summary.json.data.upcomingBookings.some((item) => item.id === studentB.id));
  assert.ok(!summary.json.data.recentActivity.some((item) => item.booking.id === studentB.id));
  await expect('assigned approver B can read document B', 200, call('bookings/[id]/documents/[documentId]', approverB, { params: { id: studentB.id, documentId: document.id } }));
  const assignedBuildings = await expect('approver building picker works', 200, call('admin/buildings', approverA));
  assert.deepEqual(assignedBuildings.map((item) => item.id), [buildings[0].id]);
  await expect('blocks of another building denied', 404, call('buildings/[slug]/blocks', approverA, { params: { slug: buildings[1].slug } }));
  const staffHiddenFromFinance = await call('admin/bookings/[id]', verifier, { params: { id: studentB.id } });
  assert.equal(staffHiddenFromFinance.status, 404);
  const noAssignment = await user('unassigned-officer', 'DOSEN_PEGAWAI', ['BUILDING_OFFICER']);
  const noRows = await expect('unassigned officer sees no booking', 200, call('admin/bookings', noAssignment));
  assert.equal(noRows.length, 0);
  const emptySummary = await expect('unassigned officer summary empty', 200, call('admin/bookings/summary', noAssignment));
  assert.equal(emptySummary.total, 0);
  const assignmentA = await prisma.buildingAssignment.findUnique({ where: { userId_buildingId_role: { userId: officerA.id, buildingId: buildings[0].id, role: 'BUILDING_OFFICER' } } });
  await expect('ADMIN revokes officer assignment', 200, call('admin/assignments/[id]', admin, { method: 'DELETE', params: { id: assignmentA.id } }));
  await expect('revoked officer cannot read previously accessible booking', 404, call('admin/bookings/[id]', officerA, { params: { id: studentBooking.id } }));
  const revokedList = await expect('revoked officer list empty', 200, call('admin/bookings', officerA));
  assert.equal(revokedList.length, 0);
  await expect('ADMIN restores officer assignment', 201, call('admin/assignments', admin, { method: 'POST', body: { userEmail: officerA.email, buildingId: buildings[0].id, role: 'BUILDING_OFFICER' } }));
  const rentalB = await booking(external, 'UMUM', buildings[1]);
  const mixed = await user('mixed-officer-finance', 'DOSEN_PEGAWAI', ['BUILDING_OFFICER', 'PAYMENT_VERIFIER']);
  await prisma.buildingAssignment.create({ data: { userId: mixed.id, buildingId: buildings[0].id, role: 'BUILDING_OFFICER' } });
  const mixedRows = await expect('mixed role union list', 200, call('admin/bookings', mixed, { query: '?statusGroup=ALL' }));
  assert.ok(mixedRows.some((row) => row.id === rentalB.id));
  assert.ok(mixedRows.some((row) => row.id === studentBooking.id));
  assert.ok(!mixedRows.some((row) => row.id === studentB.id));
  await expect('finance plus officer cannot read unrelated internal booking', 404, call('admin/bookings/[id]', mixed, { params: { id: studentB.id } }));
  const pending = await booking(staff, 'DOSEN_PEGAWAI');
  await expect('review for early close probe', 200, review(pending.id, 'START_REVIEW'));
  await expect('forward for early close probe', 200, review(pending.id, 'FORWARD'));
  const assignedDetail = await expect('assigned pending detail', 200, call('admin/bookings/[id]', approverA, { params: { id: pending.id } }));
  assert.equal(assignedDetail.capabilities.canApprove, true);
  assert.equal(assignedDetail.capabilities.canReview, false);
  const otherAssignee = await prisma.approvalStep.findFirst({ where: { bookingId: pending.id, status: 'PENDING' } });
  await prisma.approvalStep.update({ where: { id: otherAssignee.id }, data: { assigneeId: approverB.id } });
  const notMyStep = await expect('same building different assignee detail', 200, call('admin/bookings/[id]', approverA, { params: { id: pending.id } }));
  assert.equal(notMyStep.capabilities.canApprove, false);
  await expect('assigned user mismatch denied', 403, change('bookings/[id]/approve', approverA, pending.id, {}));
  await prisma.approvalStep.update({ where: { id: otherAssignee.id }, data: { assigneeId: null } });
  await expect('approve for early close probe', 200, change('bookings/[id]/approve', approverA, pending.id, {}));
  const premature = await change('bookings/[id]/complete', admin, pending.id, {});
  assert.equal(premature.status, 409);
  assert.equal((await prisma.booking.findUnique({ where: { id: pending.id } })).status, 'CONFIRMED', 'failed completion preserves reserved slot');
  observe('ROLE-07', premature.status === 200, `ADMIN completes future booking without handover: HTTP ${premature.status}`);
  const redirect = await readFile(new URL('../../frontend/src/app/(operator)/persetujuan/page.js', import.meta.url), 'utf8');
  const target = redirect.match(/redirect\('([^']+)'\)/)?.[1];
  observe('ROLE-03', Boolean(target && !canAccessOperatorPath(target, ['APPROVER'])), `approver landing=${loginDestination(null, ['APPROVER'])}; approval page redirects to forbidden ${target}`);
  assert.match(redirect, /ApprovalQueue/);
  assert.equal(loginDestination(null, ['APPROVER']), '/persetujuan');
  assert.equal(canAccessOperatorPath('/persetujuan', ['APPROVER']), true);
  const assignments = await readFile(new URL('../../frontend/src/app/(operator)/admin/penugasan/page.js', import.meta.url), 'utf8');
  observe('ROLE-04', !assignments.match(/const roleLabels\s*=\s*\{[^}]*APPROVER/s), 'assignment selector does not offer APPROVER');
  const freshApprover = await user('new-approver', 'DOSEN_PEGAWAI');
  await expect('ADMIN assigns approver through API', 201, call('admin/assignments', admin, { method: 'POST', body: { userEmail: freshApprover.email, buildingId: buildings[0].id, role: 'APPROVER' } }));
  assert.ok(await prisma.userRole.findFirst({ where: { userId: freshApprover.id, roleId: roles.APPROVER.id } }));
  const unassignedBuilding = await prisma.building.create({ data: { slug: 'audit-unassigned', name: 'No approver yet', internalLoanEnabled: true } });
  const orphan = await booking(staff, 'DOSEN_PEGAWAI', unassignedBuilding);
  await expect('review unassigned building request', 200, review(orphan.id, 'START_REVIEW'));
  await expect('forward without active approver rejected', 409, review(orphan.id, 'FORWARD'));
  assert.equal((await prisma.booking.findUnique({ where: { id: orphan.id } })).status, 'UNDER_REVIEW');
  await expect('configure approver for new building', 201, call('admin/assignments', admin, { method: 'POST', body: { userEmail: freshApprover.email, buildingId: unassignedBuilding.id, role: 'APPROVER' } }));
  await expect('forward after configuring approver succeeds', 200, review(orphan.id, 'FORWARD'));
  await expect('new approver can decide new building', 200, change('bookings/[id]/approve', freshApprover, orphan.id, {}));
  assert.equal(await prisma.notification.count({ where: { userId: approverB.id, resourceId: staffBooking.id, type: 'BOOKING_AWAITING_APPROVAL' } }), 0, 'notify only assigned approvers');
  const financeDetail = await expect('finance reads rental', 200, call('admin/bookings/[id]', verifier, { params: { id: rental.id } }));
  assert.equal(financeDetail.capabilities.canReview, false);
  assert.equal(financeDetail.capabilities.canApprove, false);
  assert.equal(financeDetail.capabilities.canComplete, false);
  const ownCancelled = await booking(external, 'UMUM');
  await expect('public cancels own unreviewed request', 200, change('bookings/[id]/cancel', external, ownCancelled.id, { reason: 'Audit batal' }));
  assert.equal(findings.length, 0, JSON.stringify(findings));
  console.log(JSON.stringify({ result: 'ROLE_REGRESSION_OK', passedChecks: checks.length, happyFlows: ['student_revision_to_completion', 'staff_approval_to_completion', 'public_payment_to_completion'], findings }, null, 2));
  if (process.argv.includes('--preview')) {
    const browserTask = await booking(staff, 'DOSEN_PEGAWAI');
    await expect('preview review', 200, review(browserTask.id, 'START_REVIEW'));
    await expect('preview forward', 200, review(browserTask.id, 'FORWARD'));
    const { previewRoleBrowser } = await import('./role-browser-preview.mjs');
    await previewRoleBrowser({ prisma, databaseUrl: isolated.toString(), storageDirectory: directory,
      actors: { approver: approverA, verifier, officer: officerA, admin }, pendingBookingId: browserTask.id });
  }
} finally {
  if (prisma) await prisma.$disconnect();
  assert.match(schema, /^codex_roles_[a-f0-9]{12}$/);
  await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await db.end();
  const target = path.resolve(directory);
  assert.ok(target.startsWith(path.join(path.resolve(os.tmpdir()), 'venueconnect-roles-')));
  await rm(target, { recursive: true, force: true });
}
