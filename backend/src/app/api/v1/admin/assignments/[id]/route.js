import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { errorResponse, successResponse } from '@/lib/api-response';
import { NotFoundError, ValidationError } from '@/server/errors';
import { recordAuditEvent } from '@/server/services/audit.service';

export async function DELETE(request, { params }) {
  try {
    const session = await resolveSession(request, ['ADMIN']);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid assignment id');
    await prisma.$transaction(async (tx) => {
      const row = await tx.buildingAssignment.findUnique({ where: { id } });
      if (!row) throw new NotFoundError('Assignment not found');
      await tx.buildingAssignment.delete({ where: { id } });
      await recordAuditEvent(tx, {
        actorId: session.user.id, action: 'building.assignment_removed',
        entityType: 'BuildingAssignment', entityId: id,
        metadata: { userId: row.userId, buildingId: row.buildingId, role: row.role }
      });
    });
    return successResponse({ removed: true });
  } catch (error) {
    return errorResponse(error);
  }
}
