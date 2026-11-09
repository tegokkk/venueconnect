import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { createTrafficService } from '@/server/services/traffic.service';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    await resolveSession(request, ['ADMIN']);
    const report = await createTrafficService(prisma).report(new URL(request.url).searchParams);
    const response = successResponse(report);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    const response = errorResponse(error);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
}
