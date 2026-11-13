import { readRegistrationMultipart } from '@/lib/bounded-multipart';
import { successResponse, errorResponse } from '@/lib/api-response';
import { ForbiddenError } from '@/server/errors';
import { limitRegistration } from '@/server/auth/registration-rate-limit';
import { registerWithIdentity } from '@/server/services/registration.service';

export async function POST(request) {
  try {
    const expected = new URL(process.env.BETTER_AUTH_URL || 'http://localhost:3000').origin;
    if (request.headers.get('origin') !== expected) throw new ForbiddenError('Request origin is not allowed');
    if (process.env.NODE_ENV === 'production' && (!process.env.BETTER_AUTH_URL
      || (process.env.BETTER_AUTH_SECRET || '').length < 32 || !process.env.SMTP_HOST || !process.env.SMTP_FROM)) {
      return Response.json({ success: false, error: { message: 'Layanan pendaftaran belum dikonfigurasi.' } }, { status: 503 });
    }
    const retryAfter = await limitRegistration(request);
    if (retryAfter) return Response.json({ success: false, error: { message: 'Terlalu banyak percobaan pendaftaran. Coba lagi nanti.' } },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } });
    return successResponse(await registerWithIdentity(await readRegistrationMultipart(request)), 201);
  } catch (error) { return errorResponse(error); }
}
