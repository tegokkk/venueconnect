import { prisma } from '@/server/db/prisma';
import { getServiceInfo } from '@/server/config/service-info';
import { ConflictError, NotFoundError } from '@/server/errors';
import { createStorageProvider } from '@/server/storage/storage-provider';
import { validateIdentitySubmission, validateIdentityContent } from '@/server/validations/identity.validation';
import { recordAuditEvent } from './audit.service';
import { createNotificationSafely } from './notification.service';

export function identityDto(row) {
  if (!row) return null;
  return {
    id: row.id, requestedCategory: row.requestedCategory, status: row.status, version: row.version,
    fileName: row.fileName, mimeType: row.mimeType, fileSize: row.fileSize,
    reviewNote: row.reviewNote, reviewedAt: row.reviewedAt, updatedAt: row.updatedAt,
    ...(row.user ? { user: { name: row.user.name, email: row.user.email, phone: row.user.phone, emailVerified: row.user.emailVerified } } : {})
  };
}

function assertEligible(user, { requireEmailVerified = true } = {}) {
  if (!user?.isActive || (requireEmailVerified && !user.emailVerified)) {
    throw new NotFoundError('Akun aktif dengan email terverifikasi diperlukan.');
  }
  if (user.userType !== 'EXTERNAL' || user.accountCategory !== 'UMUM'
    || user.roles.some(({ role }) => ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(role.name))) {
    throw new ConflictError('Kategori akun ini sudah dikelola melalui otorisasi institusi.');
  }
}

export class IdentityVerificationService {
  async getMine(userId) {
    return identityDto(await prisma.identityVerification.findUnique({ where: { userId } }));
  }

  async submit(userId, category, file) {
    if (!getServiceInfo().identityOpen) throw new ConflictError('Pemeriksaan identitas belum dibuka. Informasi kontak dan pengelolaan dokumen sedang disiapkan.');
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { roles: { include: { role: true } } } });
    assertEligible(user);
    const metadata = validateIdentitySubmission(category, user.email, file);
    const content = Buffer.from(await file.arrayBuffer());
    validateIdentityContent(content, metadata.mimeType);
    const storage = createStorageProvider();
    let key;
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        assertEligible(await tx.user.findUnique({ where: { id: userId }, include: { roles: { include: { role: true } } } }));
        const previous = await tx.identityVerification.findUnique({ where: { userId } });
        const upgradingPublicIdentity = previous?.status === 'APPROVED' && previous.requestedCategory === 'UMUM' && category !== 'UMUM';
        if (previous && previous.status !== 'REJECTED' && !upgradingPublicIdentity) {
          throw new ConflictError('Permohonan sudah diterima. Tunggu hasil pemeriksaan sebelum mengirim ulang.');
        }
        key = await storage.upload(content);
        const data = {
          requestedCategory: category, status: 'PENDING', storageKey: key, ...metadata,
          fileSize: content.length, reviewNote: null, reviewedAt: null, reviewedById: null
        };
        const row = previous
          ? await tx.identityVerification.update({ where: { userId }, data: { ...data, version: { increment: 1 } } })
          : await tx.identityVerification.create({ data: { userId, ...data } });
        await recordAuditEvent(tx, { actorId: userId, action: 'identity.submitted', entityType: 'IdentityVerification', entityId: row.id,
          metadata: { category, version: row.version } });
        return { row, oldKey: previous?.storageKey };
      }, { timeout: 20_000 });
      key = undefined; // The committed file must survive any later delivery failure.
      if (result.oldKey) await storage.delete(result.oldKey).catch(() => console.warn('Replaced identity file requires cleanup'));
      const admins = await prisma.user.findMany({ where: { isActive: true, emailVerified: true,
        roles: { some: { role: { name: 'ADMIN' } } } }, select: { id: true } }).catch(() => []);
      await Promise.all(admins.map(({ id }) => createNotificationSafely({ userId: id, type: 'IDENTITY_PENDING',
        title: 'Identitas pendaftar menunggu pemeriksaan', body: 'Buka menu Verifikasi Akun untuk menyetujui atau meminta perbaikan pendaftaran.',
        resourceType: 'IdentityVerification', resourceId: result.row.id })));
      return identityDto(result.row);
    } catch (error) {
      if (key) await storage.delete(key).catch(() => console.warn('Uncommitted identity file requires cleanup'));
      throw error;
    }
  }

  async list(status, page, pageSize) {
    const where = {
      ...(status ? { status } : {}),
      user: {
        is: {
          isActive: true,
          ...(status === 'PENDING' ? { userType: 'EXTERNAL', accountCategory: 'UMUM' } : {})
        }
      }
    };
    const [rows, total] = await Promise.all([
      prisma.identityVerification.findMany({
        where,
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { name: true, email: true, phone: true, emailVerified: true } } }
      }),
      prisma.identityVerification.count({ where })
    ]);
    return { data: rows.map(identityDto), meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async review(id, actorId, { decision, note, version }) {
    const row = await prisma.$transaction(async (tx) => {
      const initial = await tx.identityVerification.findUnique({ where: { id } });
      if (!initial) throw new NotFoundError('Permohonan tidak ditemukan.');
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${initial.userId} FOR UPDATE`;
      const current = await tx.identityVerification.findUnique({ where: { id } });
      if (current.status !== 'PENDING' || current.version !== version) {
        throw new ConflictError('Permohonan telah berubah atau diputuskan. Muat ulang antrean.');
      }
      if (initial.userId === actorId) throw new ConflictError('Tidak dapat memeriksa permohonan sendiri.');
      const user = await tx.user.findUnique({ where: { id: initial.userId }, include: { roles: { include: { role: true } } } });
      assertEligible(user, { requireEmailVerified: false });
      if (decision === 'APPROVED') {
        const member = await tx.role.upsert({ where: { name: 'MEMBER' }, create: { name: 'MEMBER' }, update: {} });
        await tx.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: member.id } },
          create: { userId: user.id, roleId: member.id }, update: {} });
        if (current.requestedCategory !== 'UMUM') {
          // Only applicant category changes: approving identity never grants an operator role.
          await tx.user.update({ where: { id: user.id }, data: { userType: 'INTERNAL', accountCategory: current.requestedCategory, emailVerified: true } });
          await tx.authSession.deleteMany({ where: { userId: user.id } });
        } else if (!user.emailVerified) {
          await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
        }
      }
      const updated = await tx.identityVerification.update({ where: { id }, data: {
        status: decision, reviewNote: note, reviewedById: actorId, reviewedAt: new Date()
      } });
      await recordAuditEvent(tx, { actorId, action: 'identity.reviewed', entityType: 'IdentityVerification', entityId: id,
        metadata: { decision, version, category: current.requestedCategory } });
      return updated;
    });
    await createNotificationSafely({ userId: row.userId, type: 'IDENTITY_REVIEWED',
      title: row.status === 'APPROVED' ? 'Identitas disetujui' : 'Identitas perlu diperbaiki',
      body: row.status === 'APPROVED'
        ? row.requestedCategory === 'UMUM' ? 'Identitas akun umum Anda telah diperiksa pengelola.' : 'Masuk kembali untuk menggunakan layanan peminjaman internal.'
        : 'Buka Profil & Identitas untuk membaca catatan dan mengirim perbaikan.',
      resourceType: 'IdentityVerification', resourceId: row.id });
    return identityDto(row);
  }

  async read(id, actor) {
    const row = await prisma.identityVerification.findUnique({ where: { id } });
    if (!row || (row.userId !== actor.id && !actor.roles.includes('ADMIN'))) throw new NotFoundError('Berkas tidak ditemukan.');
    const content = await createStorageProvider().read(row.storageKey);
    await recordAuditEvent(prisma, { actorId: actor.id, action: 'identity.downloaded', entityType: 'IdentityVerification', entityId: id });
    return { content, fileName: row.fileName, mimeType: row.mimeType };
  }
}

export const identityVerificationService = new IdentityVerificationService();
