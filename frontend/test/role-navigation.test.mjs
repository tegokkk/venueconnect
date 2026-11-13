import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessOperatorPath, loginDestination } from '../src/lib/auth-navigation.mjs';

test('pure approver lands on an accessible approval queue without ADMIN pages', () => {
  const destination = loginDestination(null, ['APPROVER']);
  assert.equal(destination, '/persetujuan');
  assert.equal(canAccessOperatorPath(destination, ['APPROVER']), true);
  assert.equal(canAccessOperatorPath('/admin/peminjaman', ['APPROVER']), false);
  assert.equal(canAccessOperatorPath('/admin/penugasan', ['APPROVER']), false);
  assert.equal(canAccessOperatorPath('/admin/pembayaran', ['APPROVER']), false);
});

test('mixed roles preserve independent payment and operator permissions', () => {
  assert.equal(canAccessOperatorPath('/admin/pembayaran', ['ADMIN']), false);
  assert.equal(canAccessOperatorPath('/admin/pembayaran', ['ADMIN', 'PAYMENT_VERIFIER']), true);
  assert.equal(canAccessOperatorPath('/persetujuan', ['APPROVER', 'BUILDING_OFFICER']), true);
  assert.equal(canAccessOperatorPath('/admin/handover', ['APPROVER', 'BUILDING_OFFICER']), true);
  assert.equal(loginDestination('//outside.invalid', ['APPROVER']), '/persetujuan');
  assert.equal(loginDestination('/admin/peminjaman', ['APPROVER']), '/persetujuan');
});
