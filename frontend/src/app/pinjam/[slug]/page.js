import { redirect } from 'next/navigation';

export const instant = false;

export default async function PinjamWizardRedirect({ params, searchParams }) {
  const { slug } = await params;
  const query = await searchParams;
  const qs = new URLSearchParams();
  if (slug) qs.set('gedung', slug);
  if (query?.purpose) qs.set('purpose', query.purpose);
  if (query?.date) qs.set('date', query.date);
  redirect(`/dashboard/ajukan?${qs.toString()}`);
}
