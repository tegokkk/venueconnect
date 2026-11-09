import { resolveSession } from '@/server/auth/session';
import { errorResponse, successResponse } from '@/lib/api-response';
import { parsePagination } from '@/server/validations/pagination.validation';
import { usageService } from '@/server/services/usage.service';

export async function GET(request) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'BUILDING_OFFICER']);
    const { searchParams } = new URL(request.url);
    const { page, pageSize } = parsePagination(searchParams);
    const result = await usageService.getUsageHistory(page, pageSize, session.user);
    return successResponse(result.data, 200, result.meta);
  } catch (error) {
    return errorResponse(error);
  }
}
