import test from 'node:test';
import assert from 'node:assert/strict';
import { getOperatorAccessContext, getBookingCapabilities } from '../src/server/auth/operator-access.js';

const actor = (roles) => ({ id: 'actor', roles });
const context = (roles, approvers = [], officers = []) => ({ actor: actor(roles), isAdmin: roles.includes('ADMIN'), approverBuildingIds: approvers, officerBuildingIds: officers });
const pending = { buildingId: 'A', requesterId: 'owner', bookingType: 'INTERNAL', status: 'AWAITING_APPROVAL',
  startsAt: new Date(Date.now() + 86_400_000), approvalSteps: [{ assigneeId: null, role: { name: 'APPROVER' } }] };

test('operators receive only capabilities for their task, building and approval assignee', () => {
  assert.equal(getBookingCapabilities(context(['APPROVER'], ['A']), pending).canApprove, true);
  assert.equal(getBookingCapabilities(context(['APPROVER'], ['B']), pending).canApprove, false);
  assert.equal(getBookingCapabilities(context(['PAYMENT_VERIFIER']), pending).canApprove, false);
  assert.equal(getBookingCapabilities(context(['BUILDING_OFFICER'], [], ['A']), pending).canReview, false);
  assert.equal(getBookingCapabilities(context(['APPROVER'], ['A']), { ...pending, approvalSteps: [{ assigneeId: 'someone-else', role: { name: 'APPROVER' } }] }).canApprove, false);
  assert.equal(getBookingCapabilities(context(['ADMIN']), pending).canApprove, true);
  assert.equal(getBookingCapabilities(context(['ADMIN']), { ...pending, approvalSteps: [] }).canApprove, false);
});

test('completion requires ADMIN, a started booking and both key records', () => {
  const started = { ...pending, status: 'CONFIRMED', startsAt: new Date(Date.now() - 60_000), usageHandover: { keyGivenAt: new Date(), keyReturnedAt: new Date() } };
  assert.equal(getBookingCapabilities(context(['ADMIN']), started).canComplete, true);
  assert.equal(getBookingCapabilities(context(['BUILDING_OFFICER'], [], ['A']), started).canComplete, false);
  assert.equal(getBookingCapabilities(context(['ADMIN']), { ...started, startsAt: new Date(Date.now() + 86_400_000) }).canComplete, false);
  assert.equal(getBookingCapabilities(context(['ADMIN']), { ...started, usageHandover: null }).canComplete, false);
  assert.equal(getBookingCapabilities(context(['ADMIN']), { ...started, usageHandover: { keyGivenAt: new Date() } }).canComplete, false);
});

test('missing actor is denied and an unassigned operator has an empty scope', async () => {
  const db = { buildingAssignment: { findMany: async () => [] } };
  await assert.rejects(getOperatorAccessContext(db, undefined), /authorized operator/);
  await assert.rejects(getOperatorAccessContext(db, actor(['MEMBER'])), /authorized operator/);
  assert.deepEqual((await getOperatorAccessContext(db, actor(['BUILDING_OFFICER']))).scope, { id: { in: [] } });
  const mixed = await getOperatorAccessContext(db, actor(['BUILDING_OFFICER', 'PAYMENT_VERIFIER']));
  assert.deepEqual(mixed.scope, { OR: [{ bookingType: 'RENTAL', status: { not: 'DRAFT' } }] });
  const adminOfficer = await getOperatorAccessContext({ buildingAssignment: { findMany: async () => [{ buildingId: 'A', role: 'BUILDING_OFFICER' }] } }, actor(['ADMIN', 'BUILDING_OFFICER']));
  assert.deepEqual(adminOfficer.scope, {});
  assert.equal(getBookingCapabilities(adminOfficer, { ...pending, status: 'CONFIRMED' }).canRecordHandover, true);
});
