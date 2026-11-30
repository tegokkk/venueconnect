import { createHash } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { prisma } from '@/server/db/prisma';
import { sendAuthEmail } from './email';
import { phoneSchema } from '@/server/validations/phone.validation';
import { notifyRegistrationIdentity } from '@/server/services/identity-notification.service';

const globalForAuth = globalThis;
// Invalidate the development singleton when registration requirements change.
const authConfigurationVersion = 'registration-identity-v1';
const cachedAuth = globalForAuth.betterAuthConfigurationVersion === authConfigurationVersion
  ? globalForAuth.betterAuthInstance : null;

// Use configured secret, or a deterministic development secret derived from DATABASE_URL
// so all Next.js/Turbopack route bundles share the exact same signing secret in dev.
// Production requests are refused in route.js / session.js until BETTER_AUTH_SECRET is configured.
const resolvedSecret =
  process.env.BETTER_AUTH_SECRET ||
  process.env.AUTH_SECRET ||
  createHash('sha256')
    .update(`venueconnect-dev-secret:${process.env.DATABASE_URL || 'local'}`)
    .digest('hex');

export const auth =
  cachedAuth ||
  betterAuth({
    database: prismaAdapter(prisma, { provider: 'postgresql', transaction: true }),
    secret: resolvedSecret,
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
    user: {
      modelName: 'User',
      additionalFields: {
        phone: { type: 'string', required: true, input: true, validator: { input: phoneSchema } },
        userType: { type: 'string', required: true, defaultValue: 'EXTERNAL', input: false },
        accountCategory: { type: 'string', required: false, defaultValue: 'UMUM', input: false },
        isActive: { type: 'boolean', required: true, defaultValue: true, input: false }
      }
    },
    session: { modelName: 'AuthSession', expiresIn: 60 * 60 * 24 },
    account: { modelName: 'AuthAccount' },
    verification: { modelName: 'AuthVerification' },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => sendAuthEmail({
        to: user.email,
        subject: 'Atur ulang kata sandi VenueConnect',
        text: `Buka tautan ini untuk mengatur ulang kata sandi Anda: ${url}`
      })
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      afterEmailVerification: (user) => notifyRegistrationIdentity(user.id).catch(() => console.warn('Identity review notification could not be delivered')),
      sendVerificationEmail: ({ user, url }) => sendAuthEmail({
        to: user.email,
        subject: 'Verifikasi email VenueConnect',
        text: `Buka tautan ini untuk memverifikasi email Anda: ${url}`
      })
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      modelName: 'AuthRateLimit',
      customRules: {
        '/sign-in/email': { window: 60, max: process.env.NODE_ENV === 'production' ? 5 : 50 },
        '/sign-up/email': { window: 3600, max: process.env.NODE_ENV === 'production' ? 5 : 30 },
        '/request-password-reset': { window: 3600, max: process.env.NODE_ENV === 'production' ? 5 : 30 }
      }
    },
    advanced: {
      useSecureCookies: (process.env.BETTER_AUTH_URL || '').startsWith('https://'),
      database: { generateId: () => crypto.randomUUID() }
    },
    plugins: [nextCookies()]
  });

if (process.env.NODE_ENV !== 'production') {
  globalForAuth.betterAuthInstance = auth;
  globalForAuth.betterAuthConfigurationVersion = authConfigurationVersion;
}
