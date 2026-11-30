import { bookingService } from '@/server/services/booking.service';
import { resolveSession } from '@/server/auth/session';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']);
    const { searchParams } = new URL(request.url);
    if (searchParams.get('mode') === 'analytics') {
      const analytics = await bookingService.getAdminBookingAnalytics(session.user, {
        period: searchParams.get('period') || 'week',
        buildingId: searchParams.get('buildingId') || ''
      });
      return successResponse(analytics);
    }
    const summary = await bookingService.getAdminOverview(session.user);
    return successResponse(summary);
  } catch (error) {
    return errorResponse(error);
  }
}
