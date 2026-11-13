import { resolveSession } from '@/server/auth/session';
import { identityVerificationService } from '@/server/services/identity-verification.service';
import { readIdentityMultipart } from '@/lib/bounded-multipart';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request) {
  try {
    const { user } = await resolveSession(request);
    return successResponse(await identityVerificationService.getMine(user.id));
  } catch (error) { return errorResponse(error); }
}

export async function POST(request) {
  try {
    const { user } = await resolveSession(request);
    const { category, file } = await readIdentityMultipart(request);
    return successResponse(await identityVerificationService.submit(user.id, category, file), 201);
  } catch (error) { return errorResponse(error); }
}
