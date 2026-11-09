import { timingSafeEqual } from 'node:crypto';
import { bookingExpiryService } from '@/server/services/booking-expiry.service';

export async function POST(request) {
  const secret = process.env.JOB_SECRET;
  const supplied = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
  if (!secret || secret.length < 32 || supplied.length !== secret.length
    || !timingSafeEqual(Buffer.from(supplied), Buffer.from(secret))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await bookingExpiryService.expireAllOverdueBookings({ limit: 1000 });
    const status = result.failedCount > 0 ? 500 : 200;
    return Response.json({
      found: result.totalFound,
      expired: result.expiredCount,
      heldForVerification: result.heldForVerificationCount,
      failed: result.failedCount
    }, { status });
  } catch {
    return Response.json({ error: 'Expiry job failed' }, { status: 500 });
  }
}
