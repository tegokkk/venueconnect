import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { readJsonBody } from '@/lib/api-request';
import { errorResponse, successResponse } from '@/lib/api-response';
import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { recordAuditEvent } from '@/server/services/audit.service';

const institutionalEmail = z.string().trim().toLowerCase().email().refine(
  (email) => email.endsWith('@polinela.ac.id') || email.endsWith('.polinela.ac.id'),
  'Use a Polinela institutional email'
);
const authorizationSchema = z.object({
  email: institutionalEmail,
  category: z.enum(['MAHASISWA', 'DOSEN_PEGAWAI', 'PAYMENT_VERIFIER']),
  verificationReference: z.string().trim().min(6).max(150)
}).strict();

function accountDto(user) {
  return {
    id: user.id, name: user.name, email: user.email,
    phone: user.phone ?? null,
    emailVerified: user.emailVerified, isActive: user.isActive,
    userType: user.userType, accountCategory: user.accountCategory,
    operatorUnit: user.operatorUnit ?? null,
    roles: user.roles.map(({ role }) => role.name),
    assignmentCount: user._count?.buildingAssignments ?? 0
  };
}

export async function GET(request) {
  try {
    await resolveSession(request, ['ADMIN']);
    const { searchParams } = new URL(request.url);
    const rawEmail = searchParams.get('email');
    if (searchParams.get('list') === '1' || rawEmail === null) {
      const users = await prisma.user.findMany({
        orderBy: [{ isActive: 'desc' }, { userType: 'asc' }, { name: 'asc' }],
        take: 300,
        include: {
          roles: { include: { role: true } },
          _count: { select: { buildingAssignments: true } }
        }
      });
      return successResponse(users.map(accountDto));
    }
    const email = institutionalEmail.safeParse(rawEmail);
    if (!email.success) throw new ValidationError('Enter a valid Polinela email');
    const user = await prisma.user.findUnique({
      where: { email: email.data },
      include: {
        roles: { include: { role: true } },
        _count: { select: { buildingAssignments: true } }
      }
    });
    return successResponse(user ? accountDto(user) : null);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const session = await resolveSession(request, ['ADMIN']);
    const parsed = authorizationSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ValidationError('Invalid account authorization', parsed.error.format());
    const { email, category, verificationReference } = parsed.data;
    const account = await prisma.$transaction(async (tx) => {
      const candidate = await tx.user.findUnique({ where: { email }, select: { id: true } });
      if (candidate) await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${candidate.id} FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { email }, include: { roles: { include: { role: true } } }
      });
      if (!user || !user.isActive || !user.emailVerified) {
        throw new NotFoundError('An active, email-verified institutional account is required');
      }
      if (user.id === session.user.id || user.roles.some(({ role }) => role.name === 'ADMIN')) {
        throw new ConflictError('An administrator account cannot be changed here');
      }
      if (category === 'MAHASISWA' && user.roles.some(({ role }) =>
        ['APPROVER', 'BUILDING_OFFICER', 'PAYMENT_VERIFIER'].includes(role.name))) {
        throw new ConflictError('Remove staff duties before assigning the student category');
      }
      const nextCategory = category === 'PAYMENT_VERIFIER' ? 'DOSEN_PEGAWAI' : category;
      await tx.user.update({
        where: { id: user.id }, data: { userType: 'INTERNAL', accountCategory: nextCategory }
      });
      const roleName = category === 'PAYMENT_VERIFIER' ? 'PAYMENT_VERIFIER' : 'MEMBER';
      const role = await tx.role.upsert({ where: { name: roleName }, create: { name: roleName }, update: {} });
      await tx.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        create: { userId: user.id, roleId: role.id }, update: {}
      });
      if (category !== 'PAYMENT_VERIFIER') {
        const verifier = await tx.role.findUnique({ where: { name: 'PAYMENT_VERIFIER' } });
        if (verifier) await tx.userRole.deleteMany({ where: { userId: user.id, roleId: verifier.id } });
      }
      await tx.authSession.deleteMany({ where: { userId: user.id } });
      const pendingIdentity = await tx.identityVerification.findUnique({ where: { userId: user.id } });
      if (pendingIdentity?.status === 'PENDING') {
        await tx.identityVerification.update({ where: { id: pendingIdentity.id }, data: {
          status: pendingIdentity.requestedCategory === nextCategory ? 'APPROVED' : 'REJECTED',
          reviewNote: `Kategori ditetapkan melalui pemeriksaan institusi: ${verificationReference}`,
          reviewedById: session.user.id, reviewedAt: new Date()
        } });
      }
      await recordAuditEvent(tx, {
        actorId: session.user.id, action: 'account.institutional_authorized',
        entityType: 'User', entityId: user.id,
        metadata: { email, category, verificationReference, previousCategory: user.accountCategory }
      });
      const updated = await tx.user.findUniqueOrThrow({
        where: { id: user.id }, include: { roles: { include: { role: true } } }
      });
      return accountDto(updated);
    });
    return successResponse(account);
  } catch (error) {
    return errorResponse(error);
  }
}
