import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/server/auth/auth';

const handlers = toNextJsHandler(auth);

function configured() {
  return process.env.NODE_ENV !== 'production' || (process.env.BETTER_AUTH_URL
    && (process.env.BETTER_AUTH_SECRET || '').length >= 32
    && (process.env.ALLOW_NO_SMTP === 'true' || (process.env.SMTP_HOST && process.env.SMTP_FROM)));
}

export async function GET(request, context) {
  if (!configured()) return Response.json({ error: 'Authentication is not configured' }, { status: 503 });
  return handlers.GET(request, context);
}

export async function POST(request, context) {
  if (!configured()) return Response.json({ error: 'Authentication is not configured' }, { status: 503 });
  return handlers.POST(request, context);
}
