import { prisma } from '@/server/db/prisma';
import { createNotificationSafely } from './notification.service';

export async function notifyRegistrationIdentity(userId) {
  const identity = await prisma.identityVerification.findUnique({ where: { userId }, select: { id: true, status: true } });
  if (identity?.status !== 'PENDING') return;
  const admins = await prisma.user.findMany({ where: { isActive: true, emailVerified: true,
    roles: { some: { role: { name: 'ADMIN' } } } }, select: { id: true } });
  await Promise.all(admins.map(({ id }) => createNotificationSafely({ userId: id, type: 'IDENTITY_PENDING',
    title: 'Pendaftaran akun baru menunggu verifikasi', body: 'Buka menu Verifikasi Akun untuk memeriksa berkas dan menyetujui pendaftaran.',
    resourceType: 'IdentityVerification', resourceId: identity.id })));
}
