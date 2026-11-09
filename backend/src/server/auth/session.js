import { ForbiddenError, UnauthorizedError } from '@/server/errors';
import { prisma } from '@/server/db/prisma';
import { auth } from './auth';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function resolveSession(request, roles = []) {
  const developmentUserId = process.env.NODE_ENV === 'development' ? request.headers.get('x-user-id') : null;
  let userId = developmentUserId;
  if (!userId) {
    if (process.env.NODE_ENV === 'production' && (!process.env.BETTER_AUTH_URL
      || (process.env.BETTER_AUTH_SECRET || '').length < 32)) {
      throw new UnauthorizedError('Authentication is not configured');
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const origin = request.headers.get('origin');
      const expectedOrigin = new URL(process.env.BETTER_AUTH_URL || 'http://localhost:3000').origin;
      if (!origin || origin !== expectedOrigin) {
        throw new ForbiddenError('Request origin is not allowed');
      }
    }
    const session = await auth.api.getSession({ headers: request.headers });
    userId = session?.user?.id;
  }
  if (!userId || !UUID_PATTERN.test(userId)) {
    throw new UnauthorizedError('A valid session is required');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      isActive: true,
      emailVerified: true,
      operatorUnit: true,
      roles: { select: { role: { select: { name: true } } } }
    }
  });

  if (!user?.isActive) {
    throw new UnauthorizedError('An active account is required');
  }
  if (!developmentUserId && !user.emailVerified) {
    throw new UnauthorizedError('Email verification is required');
  }

  const actualRoles = user.roles.map(({ role }) => role.name);
  if (process.env.NODE_ENV === 'production' && actualRoles.includes('ADMIN')
    && user.operatorUnit !== 'SUBBAGIAN_RUMAH_TANGGA') {
    throw new ForbiddenError('Administrator unit assignment is required');
  }
  const hasRequiredRole = roles.length === 0
    || roles.some((role) => actualRoles.includes(role));

  if (!hasRequiredRole) {
    throw new ForbiddenError('The account does not have the required role');
  }

  return { user: { id: user.id, roles: actualRoles } };
}
