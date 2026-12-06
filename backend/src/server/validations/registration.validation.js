import { z } from 'zod';
import { phoneSchema } from './phone.validation.js';

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase().max(254).refine(
    (value) => /^[^@\s]+@gmail\.com$/i.test(value),
    { message: 'Pendaftaran akun baru wajib menggunakan alamat email @gmail.com.' }
  ),
  phone: phoneSchema,
  password: z.string().min(12).max(128),
  category: z.enum(['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM'])
}).strict();
