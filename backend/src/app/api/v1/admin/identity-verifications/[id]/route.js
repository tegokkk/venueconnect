import { z } from 'zod';
import { resolveSession } from '@/server/auth/session';
import { identityVerificationService } from '@/server/services/identity-verification.service';
import { readJsonBody } from '@/lib/api-request';
import { successResponse, errorResponse } from '@/lib/api-response';
import { ValidationError } from '@/server/errors';

const schema = z.object({ decision: z.enum(['APPROVED', 'REJECTED']), note: z.string().trim().min(6).max(1000), version: z.number().int().positive() }).strict();

export async function POST(request, { params }) {
  try {
    const { user } = await resolveSession(request, ['ADMIN']);
    const { id } = await params;
    const parsed = schema.safeParse(await readJsonBody(request));
    if (!z.string().uuid().safeParse(id).success || !parsed.success) throw new ValidationError('Keputusan, catatan pemeriksaan, dan versi permohonan wajib diisi.');
    return successResponse(await identityVerificationService.review(id, user.id, parsed.data));
  } catch (error) { return errorResponse(error); }
}
