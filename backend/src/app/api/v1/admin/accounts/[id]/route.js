import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { readJsonBody } from '@/lib/api-request';
import { errorResponse, successResponse } from '@/lib/api-response';
import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { recordAuditEvent } from '@/server/services/audit.service';

const statusSchema = z.object({
  isActive: z.boolean(),
  verificationReference: z.string().trim().min(6).max(150)
}).strict();

export async function PATCH(request, { params }) {
  try {
    const session = await resolveSession(request, ['ADMIN']);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid account id');
    const parsed = statusSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ValidationError('Invalid account status change', parsed.error.format());
    const { isActive, verificationReference } = parsed.data;
    if (id === session.user.id) throw new ConflictError('Administrators cannot change their own account status');
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id }, include: { roles: { include: { role: true } } }
      });
      if (!user) throw new NotFoundError('Account not found');
      if (user.roles.some(({ role }) => role.name === 'ADMIN')) {
        throw new ConflictError('Administrator accounts cannot be changed here');
      }
      const isInstitutional = user.email.endsWith('@polinela.ac.id') || user.email.endsWith('.polinela.ac.id');
      if (isActive && (!user.emailVerified || !isInstitutional)) {
        throw new ConflictError('Only verified institutional accounts can be reactivated here');
      }
      const result = await tx.user.update({ where: { id }, data: { isActive } });
      await tx.authSession.deleteMany({ where: { userId: id } });
      await recordAuditEvent(tx, {
        actorId: session.user.id, action: isActive ? 'account.reactivated' : 'account.deactivated',
        entityType: 'User', entityId: id,
        metadata: { email: user.email, verificationReference, previousStatus: user.isActive }
      });
      return result;
    });
    return successResponse({ id: updated.id, isActive: updated.isActive });
  } catch (error) {
    return errorResponse(error);
  }
}
