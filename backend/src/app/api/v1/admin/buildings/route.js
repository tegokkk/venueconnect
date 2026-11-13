import { buildingService } from '@/server/services/building.service';
import { resolveSession } from '@/server/auth/session';
import { parsePagination } from '@/server/validations/pagination.validation';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']);
    const { searchParams } = new URL(request.url);
    const { page, pageSize } = parsePagination(searchParams);
    const result = await buildingService.getAdminBuildings(page, pageSize, session.user);
    return successResponse(result.data, 200, result.meta);
  } catch (error) {
    return errorResponse(error);
  }
}
