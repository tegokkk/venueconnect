import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { readJsonBody } from '@/lib/api-request';
import { errorResponse, successResponse } from '@/lib/api-response';
import { NotFoundError, ValidationError } from '@/server/errors';
import { recordAuditEvent } from '@/server/services/audit.service';

const assignmentSchema = z.object({
  userEmail: z.string().trim().email(), buildingId: z.string().uuid(),
  role: z.enum(['APPROVER', 'BUILDING_OFFICER'])
}).strict();

export async function GET(request) {
  try {
    await resolveSession(request, ['ADMIN']);
    const assignments = await prisma.buildingAssignment.findMany({
      orderBy: [{ building: { name: 'asc' } }, { role: 'asc' }, { user: { name: 'asc' } }],
      select: {
        id: true, role: true, createdAt: true,
        user: { select: { id: true, name: true, email: true, isActive: true } },
        building: { select: { id: true, name: true, isActive: true } }
      },
      take: 500
    });
    return successResponse(assignments);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const session = await resolveSession(request, ['ADMIN']);
    const parsed = assignmentSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ValidationError('Invalid assignment', parsed.error.format());
    const { userEmail, buildingId, role } = parsed.data;
    const lowerEmail = userEmail.toLowerCase();
    if (!lowerEmail.endsWith('@polinela.ac.id') && !lowerEmail.endsWith('.polinela.ac.id')) {
      throw new ValidationError('Operator must use a verified Polinela staff email');
    }
    const assignment = await prisma.$transaction(async (tx) => {
      const [user, building] = await Promise.all([
        tx.user.findUnique({
          where: { email: userEmail.toLowerCase() },
          select: { id: true, isActive: true, emailVerified: true, userType: true, accountCategory: true,
            roles: { select: { role: { select: { name: true } } } } }
        }),
        tx.building.findUnique({ where: { id: buildingId }, select: { isActive: true } })
      ]);
      if (!user?.isActive || !user.emailVerified || !building?.isActive) {
        throw new NotFoundError('Verified active user and building are required');
      }
      const isAuthorizedStaffOrOperator =
        user.accountCategory === 'DOSEN_PEGAWAI' ||
        user.roles.some((entry) => ['BUILDING_OFFICER', 'APPROVER', 'ADMIN'].includes(entry.role.name));
      if (user.userType !== 'INTERNAL' || !isAuthorizedStaffOrOperator) {
        throw new ValidationError('Authorize this staff account using an official verification reference first');
      }
      const userId = user.id;
      if (!user.roles.some((entry) => entry.role.name === role)) {
        const operatorRole = await tx.role.upsert({
          where: { name: role }, create: { name: role }, update: {}
        });
        await tx.userRole.create({ data: { userId, roleId: operatorRole.id } });
        await tx.authSession.deleteMany({ where: { userId } });
      }
      const row = await tx.buildingAssignment.upsert({
        where: { userId_buildingId_role: { userId, buildingId, role } },
        update: {}, create: { userId, buildingId, role }
      });
      await recordAuditEvent(tx, {
        actorId: session.user.id, action: 'building.assignment_created',
        entityType: 'BuildingAssignment', entityId: row.id,
        metadata: { userId, buildingId, role }
      });
      return row;
    });
    return successResponse(assignment, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
