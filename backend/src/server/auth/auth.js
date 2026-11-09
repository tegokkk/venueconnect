import { randomBytes, randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { prisma } from '@/server/db/prisma';
import { sendAuthEmail } from './email';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql', transaction: true }),
  // An ephemeral build/development secret avoids the library's default secret.
  // Production requests are refused until BETTER_AUTH_SECRET is configured.
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET || randomBytes(32).toString('hex'),
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  user: {
    modelName: 'User',
    additionalFields: {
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
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 3600, max: 5 },
      '/request-password-reset': { window: 3600, max: 5 }
    }
  },
  advanced: { database: { generateId: () => randomUUID() } },
  plugins: [nextCookies()]
});
