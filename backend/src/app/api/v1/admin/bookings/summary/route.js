import { bookingService } from '@/server/services/booking.service';
import { resolveSession } from '@/server/auth/session';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    await resolveSession(request, ['ADMIN']);
    const summary = await bookingService.getAdminOverview();
    return successResponse(summary);
  } catch (error) {
    return errorResponse(error);
  }
}
