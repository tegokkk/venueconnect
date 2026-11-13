import { resolveSession } from '@/server/auth/session';
import { identityVerificationService } from '@/server/services/identity-verification.service';
import { parsePagination } from '@/server/validations/pagination.validation';
import { successResponse, errorResponse } from '@/lib/api-response';
import { ValidationError } from '@/server/errors';

export async function GET(request) {
  try {
    await resolveSession(request, ['ADMIN']);
    const params = new URL(request.url).searchParams;
    const status = params.get('status') || 'PENDING';
    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw new ValidationError('Status tidak valid.');
    const { page, pageSize } = parsePagination(params);
    const result = await identityVerificationService.list(status, page, pageSize);
    return successResponse(result.data, 200, result.meta);
  } catch (error) { return errorResponse(error); }
}
