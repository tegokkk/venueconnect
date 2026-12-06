import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { prisma } from '@/server/db/prisma';
import { auth } from '@/server/auth/auth';
import { getServiceInfo } from '@/server/config/service-info';
import { ConflictError, ValidationError } from '@/server/errors';
import { createStorageProvider } from '@/server/storage/storage-provider';
import { registrationSchema } from '@/server/validations/registration.validation';
import { validateIdentitySubmission, validateIdentityContent } from '@/server/validations/identity.validation';
import { recordAuditEvent } from './audit.service';
import { notifyRegistrationIdentity } from './identity-notification.service';

export async function registerWithIdentity(input) {
  if (!getServiceInfo().identityOpen) throw new ConflictError('Pendaftaran dengan berkas identitas belum dibuka. Informasi layanan sedang disiapkan pengelola.');
  const { file, ...fields } = input;
  const parsed = registrationSchema.safeParse(fields);
  if (!parsed.success) {
    const emailMessage = parsed.error.issues.find((issue) => issue.path[0] === 'email')?.message;
    throw new ValidationError(
      emailMessage || 'Periksa nama, email (@gmail.com), nomor WhatsApp, kategori, dan kata sandi (12–128 karakter).',
      parsed.error.format()
    );
  }
  const { name, email, phone, password, category } = parsed.data;
  const metadata = validateIdentitySubmission(category, email, file);
  const content = Buffer.from(await file.arrayBuffer());
  validateIdentityContent(content, metadata.mimeType);
  const hashedPassword = await hashPassword(password);
  const accepted = { submitted: true, verificationEmailSent: true };
  // Keep duplicate registration responses generic and never replace an existing account's identity.
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return accepted;
  const storage = createStorageProvider();
  let key = await storage.upload(content);
  let createdUserId;
  try {
    const userId = randomUUID();
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: {
        id: userId, name, email, phone, userType: 'EXTERNAL', accountCategory: 'UMUM', emailVerified: false,
        authAccounts: { create: { id: randomUUID(), accountId: userId, providerId: 'credential', password: hashedPassword } },
        identityVerification: { create: { requestedCategory: category, storageKey: key, ...metadata, fileSize: content.length } }
      }, select: { id: true, identityVerification: { select: { id: true } } } });
      await recordAuditEvent(tx, { actorId: user.id, action: 'identity.submitted', entityType: 'IdentityVerification',
        entityId: user.identityVerification.id, metadata: { category, version: 1, source: 'registration' } });
    });
    createdUserId = userId;
    key = undefined;
  } catch (error) {
    if (key) await storage.delete(key).catch(() => console.warn('Uncommitted registration file requires cleanup'));
    if (error.code === 'P2002' && await prisma.user.findUnique({ where: { email }, select: { id: true } })) return accepted;
    throw error;
  }
  if (createdUserId) {
    await notifyRegistrationIdentity(createdUserId).catch(() => console.warn('Admin registration notification could not be delivered'));
  }
  // Delivery failure must not roll back the account or discard its committed document.
  try {
    await auth.api.sendVerificationEmail({ body: { email, callbackURL: '/masuk?verified=1&redirect=%2Fakun%2Fprofil' } });
  } catch {
    return { ...accepted, verificationEmailSent: false };
  }
  return accepted;
}
