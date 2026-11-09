import test from 'node:test';
import assert from 'node:assert/strict';
import { groupAvailabilitySlots } from '../src/lib/calendar-slots.mjs';
const range = {start:'2026-11-01', end:'2026-12-01'};
test('WIB date and midnight exclusive end are consistent across browser timezones', () => {
 const result = groupAvailabilitySlots([{startsAt:'2026-11-01T16:00:00Z', endsAt:'2026-11-01T17:00:00Z',status:'BOOKED'}],range);
 assert.equal(result.length,1); assert.equal(result[0].day.getDate(),1); assert.equal(result[0].events[0].time,'23.00 – 24.00');
});
test('multi-day blocks appear on every affected date and are clipped to visible range', () => {
 const result = groupAvailabilitySlots([{startsAt:'2026-10-31T16:00:00Z',endsAt:'2026-11-02T02:00:00Z',status:'BLOCKED'}],range);
 assert.deepEqual(result.map(d=>d.day.getDate()),[1,2]); assert.equal(result[1].events[0].time,'00.00 – 09.00');
});
test('out of range slots are omitted and malformed slots fail closed', () => {
 assert.deepEqual(groupAvailabilitySlots([{startsAt:'2026-12-03T00:00:00Z',endsAt:'2026-12-04T00:00:00Z'}],range),[]);
 assert.throws(()=>groupAvailabilitySlots([{startsAt:'bad',endsAt:'bad'}],range));
});
