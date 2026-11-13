import { z } from 'zod';

export const phoneSchema = z.string()
  .trim()
  .max(40)
  .regex(/^\+?[\d\s().-]+$/, 'Masukkan nomor WhatsApp yang valid')
  .transform((value) => {
    const digits = value.replace(/[^\d]/g, '');
    return '+' + (digits.startsWith('0') ? '62' + digits.slice(1) : digits);
  })
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Nomor WhatsApp wajib diisi dengan 8–15 digit termasuk kode negara'));
