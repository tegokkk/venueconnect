import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    const session = await resolveSession(request);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, phone: true, accountCategory: true, userType: true }
    });
    return successResponse({ ...user, roles: session.user.roles });
  } catch (error) {
    return errorResponse(error);
  }
}
