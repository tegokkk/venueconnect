import { z } from 'zod';
import { phoneSchema } from './phone.validation.js';

export const createBookingSchema = z.object({
  phone: phoneSchema,
  buildingId: z.string().uuid('Invalid building ID'),
  bookingType: z.enum(['INTERNAL', 'RENTAL']),
  applicantCategory: z.enum(['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM']),
  eventName: z.string().trim().min(3, 'Event name must be at least 3 characters').max(100, 'Event name must be at most 100 characters'),
  eventDescription: z.string().trim().max(2000).optional(),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  attendeeCount: z.number().int().positive().optional(),
  requestedFacilityIds: z.array(z.string().uuid()).max(30).default([]),
  requestKey: z.string().uuid().optional(),
  rateConfirmation: z.object({
    id: z.string().uuid(),
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
    updatedAt: z.string().datetime({ offset: true })
  }).strict().optional(),
}).strict().refine((data) => {
  return new Date(data.endsAt) > new Date(data.startsAt);
}, {
  message: 'End time must be after start time',
  path: ['endsAt'],
});

export const studentRevisionSchema = z.object({
  eventName: z.string().trim().min(3).max(100).optional(),
  eventDescription: z.string().trim().max(2000).nullable().optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  attendeeCount: z.number().int().positive().nullable().optional(),
  note: z.string().trim().max(2000).optional().default('')
}).strict();
