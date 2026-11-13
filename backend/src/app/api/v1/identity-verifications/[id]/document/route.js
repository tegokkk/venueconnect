import { z } from 'zod';
import { resolveSession } from '@/server/auth/session';
import { identityVerificationService } from '@/server/services/identity-verification.service';
import { errorResponse } from '@/lib/api-response';
import { ValidationError } from '@/server/errors';

export async function GET(request, { params }) {
  try {
    const { user } = await resolveSession(request);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) throw new ValidationError('ID permohonan tidak valid.');
    const file = await identityVerificationService.read(id, user);
    return new Response(file.content, { headers: { 'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${file.fileName}"`, 'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  } catch (error) { return errorResponse(error); }
}
