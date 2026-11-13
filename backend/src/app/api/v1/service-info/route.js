import { getServiceInfo } from '@/server/config/service-info';
import { successResponse } from '@/lib/api-response';
import { connection } from 'next/server';

export async function GET() {
  await connection();
  const response = successResponse(getServiceInfo());
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
