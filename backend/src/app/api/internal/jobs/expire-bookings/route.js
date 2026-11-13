import { timingSafeEqual } from 'node:crypto';
import { bookingExpiryService } from '@/server/services/booking-expiry.service';
import { prisma } from '@/server/db/prisma';

function authorized(request) {
  const secret = process.env.JOB_SECRET;
  const supplied = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
  return Boolean(secret && secret.length >= 32 && Buffer.byteLength(supplied) === Buffer.byteLength(secret)
    && timingSafeEqual(Buffer.from(supplied), Buffer.from(secret)));
}

export async function GET(request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const state = await prisma.jobState.findUnique({ where: { name: 'expire-bookings' } });
    const hours = Number(process.env.PAYMENT_REVIEW_SLA_HOURS || 24);
    const overdueVerification = await prisma.payment.count({ where: {
      status: 'PENDING_VERIFICATION', dueAt: { lte: new Date() },
      proofUploadedAt: { lte: new Date(Date.now() - hours * 3_600_000) },
      booking: { status: 'AWAITING_PAYMENT' }
    } });
    const healthy = Boolean(state?.lastSuccessAt && Date.now() - state.lastSuccessAt.getTime() < 300_000
      && (!state.lastFailureAt || state.lastSuccessAt >= state.lastFailureAt) && overdueVerification === 0);
    return Response.json({ healthy, state, overdueVerification }, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ healthy: false }, { status: 503 }); }
}

export async function POST(request) {
  if (!authorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const now = new Date();
  try {
    const result = await bookingExpiryService.expireAllOverdueBookings({ limit: 1000 });
    const status = result.failedCount > 0 ? 500 : 200;
    const summary = {
      found: result.totalFound,
      expired: result.expiredCount,
      heldForVerification: result.heldForVerificationCount,
      failed: result.failedCount
    };
    const fields = { lastAttemptAt: now, lastResult: summary,
      ...(status === 200 ? { lastSuccessAt: new Date() } : { lastFailureAt: new Date() }) };
    await prisma.jobState.upsert({ where: { name: 'expire-bookings' }, create: { name: 'expire-bookings', ...fields }, update: fields });
    console.log(JSON.stringify({ event: 'booking.expiry', ...summary }));
    return Response.json(summary, { status });
  } catch {
    await prisma.jobState.upsert({ where: { name: 'expire-bookings' },
      create: { name: 'expire-bookings', lastAttemptAt: now, lastFailureAt: new Date() },
      update: { lastAttemptAt: now, lastFailureAt: new Date() } }).catch(() => {});
    console.error(JSON.stringify({ event: 'booking.expiry.failed' }));
    return Response.json({ error: 'Expiry job failed' }, { status: 500 });
  }
}
