import { redirect } from 'next/navigation';
import { getBuilding } from '@/lib/api-client';

export const instant = false;

export default async function NewBookingRoute({ searchParams }) {
  const params = await searchParams;
  const buildingId = typeof params?.buildingId === 'string' ? params.buildingId : '';
  let buildingSlug = '';
  if (buildingId) {
    try {
      const building = await getBuilding(buildingId);
      buildingSlug = building?.slug ?? '';
    } catch {
      // Ignored if API is temporarily unavailable
    }
  }

  const query = new URLSearchParams();
  if (buildingSlug) {
    query.set('gedung', buildingSlug);
  } else if (buildingId) {
    query.set('buildingId', buildingId);
  }
  if (params?.purpose) query.set('purpose', params.purpose);
  if (params?.date) query.set('date', params.date);

  const queryString = query.toString() ? `?${query.toString()}` : '';
  redirect(`/dashboard/ajukan${queryString}`);
}
