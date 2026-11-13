import BookingDetailView from './booking-detail-view';

export const instant = false;

export default async function DetailPengajuan({ params, searchParams }) {
  const { id } = await params;
  const query = await searchParams;
  const from = typeof query?.from === 'string' && query.from.startsWith('/dashboard?') ? query.from : '/dashboard';
  return <BookingDetailView bookingId={id} backHref={from} />;
}
