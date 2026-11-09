import { resolveSession } from '@/server/auth/session';
import { errorResponse, successResponse } from '@/lib/api-response';
import { parsePagination } from '@/server/validations/pagination.validation';
import { usageService } from '@/server/services/usage.service';

export async function GET(request) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'BUILDING_OFFICER']);
    const { searchParams } = new URL(request.url);
    const { page, pageSize } = parsePagination(searchParams);
    const stage = searchParams.get('stage') || '';
    const result = await usageService.getAdminUsage(page, pageSize, session.user, stage);
    return successResponse(result.data, 200, result.meta);
  } catch (error) {
    return errorResponse(error);
  }
}
