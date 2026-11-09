import { prisma } from '@/server/db/prisma';
import { createTrafficService } from '@/server/services/traffic.service';
import { ignoredTrafficRequest, readPageviewBody } from '@/server/analytics/traffic';
import { ForbiddenError } from '@/server/errors';
import { errorResponse } from '@/lib/api-response';

export async function POST(request) {
  try {
    const configuredOrigin = process.env.BETTER_AUTH_URL || (process.env.NODE_ENV !== 'production' ? 'http://localhost:3000' : null);
    if (!configuredOrigin || request.headers.get('origin') !== new URL(configuredOrigin).origin) {
      throw new ForbiddenError('Request origin is not allowed');
    }
    if (ignoredTrafficRequest(request)) return new Response(null, { status: 204 });
    const event = await readPageviewBody(request);
    const result = await createTrafficService(prisma).record(event);
    if (!result.accepted) return Response.json({ success: false, error: { message: 'Terlalu banyak kunjungan.' } }, {
      status: 429, headers: { 'Retry-After': String(result.retryAfter), 'Cache-Control': 'no-store' }
    });
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
