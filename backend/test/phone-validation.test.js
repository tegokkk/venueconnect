import assert from 'node:assert/strict';
import test from 'node:test';
import { phoneSchema } from '../src/server/validations/phone.validation.js';
import { createBookingSchema } from '../src/server/validations/booking.validation.js';
import { normalizeWhatsApp } from '../../frontend/src/lib/whatsapp.mjs';

test('WhatsApp formats normalize consistently on client and server', () => {
  for (const [input, expected] of [
    ['081234567890', '+6281234567890'],
    ['6281234567890', '+6281234567890'],
    [' +62 (812) 3456-7890 ', '+6281234567890'],
    ['+1 202 555 0123', '+12025550123'],
    ['+123456789012345', '+123456789012345']
  ]) {
    assert.equal(phoneSchema.parse(input), expected);
    assert.equal(normalizeWhatsApp(input), expected);
  }
});

test('missing, malformed, and oversized WhatsApp numbers are rejected', () => {
  for (const input of [undefined, null, 81234567890, '', '   ', '123', 'hello081234567890',
    '0812<script>', '08+1234567890', '++6281234567890', '+1234567890123456', '0'.repeat(41)]) {
    assert.equal(phoneSchema.safeParse(input).success, false, String(input));
    assert.equal(normalizeWhatsApp(input), '', String(input));
  }
});

test('every applicant category must include a valid WhatsApp number', () => {
  for (const applicantCategory of ['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM']) {
    const booking = {
      buildingId: '123e4567-e89b-42d3-a456-426614174000',
      applicantCategory,
      bookingType: applicantCategory === 'UMUM' ? 'RENTAL' : 'INTERNAL',
      eventName: 'Seminar kampus',
      startsAt: '2099-01-01T01:00:00Z',
      endsAt: '2099-01-01T03:00:00Z'
    };
    for (const phone of [undefined, '', 'invalid', '123']) {
      const result = createBookingSchema.safeParse({ ...booking, phone });
      assert.equal(result.success, false);
      assert(result.error.issues.some((issue) => issue.path[0] === 'phone'));
    }
    assert.equal(createBookingSchema.parse({ ...booking, phone: '081234567890' }).phone, '+6281234567890');
  }
});
