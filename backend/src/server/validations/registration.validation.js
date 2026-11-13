import { z } from 'zod';
import { phoneSchema } from './phone.validation.js';

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase().max(254),
  phone: phoneSchema,
  password: z.string().min(12).max(128),
  category: z.enum(['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM'])
}).strict();
