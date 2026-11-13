import { prisma } from '@/server/db/prisma';
import { createNotificationSafely } from './notification.service';

export async function notifyRegistrationIdentity(userId) {
  const identity = await prisma.identityVerification.findUnique({ where: { userId }, select: { id: true, status: true } });
  if (identity?.status !== 'PENDING') return;
  const admins = await prisma.user.findMany({ where: { isActive: true, emailVerified: true,
    roles: { some: { role: { name: 'ADMIN' } } } }, select: { id: true } });
  await Promise.all(admins.map(({ id }) => createNotificationSafely({ userId: id, type: 'IDENTITY_PENDING',
    title: 'Identitas pendaftar menunggu pemeriksaan', body: 'Pendaftar telah memverifikasi email. Buka antrean verifikasi identitas untuk memeriksa berkasnya.',
    resourceType: 'IdentityVerification', resourceId: identity.id })));
}
