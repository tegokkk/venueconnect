'use client';

import useSWR from 'swr';
import { apiClient } from '@/lib/api-client';

export default function ServiceInformation({ paymentOnly = false }) {
  const { data, error, isLoading } = useSWR('public-service-info', () => apiClient.get('/service-info'), { shouldRetryOnError: false });
  const info = data?.data;
  if (isLoading) return <p role="status" className="text-sm">Memuat informasi layanan…</p>;
  if (error || !info) return <p role="alert" className="text-sm text-[#991B1B]">Informasi layanan belum dapat dimuat. Pastikan instruksi pembayaran resmi tersedia sebelum melakukan transfer.</p>;
  return <section aria-label="Informasi layanan resmi" className="space-y-3 rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] p-4 text-sm">
    {paymentOnly && <h3 className="font-bold">Tujuan Pembayaran Resmi</h3>}
    {info.payment ? <dl className="space-y-1"><div><dt className="inline font-semibold">Bank: </dt><dd className="inline">{info.payment.bank}</dd></div><div><dt className="inline font-semibold">Atas nama: </dt><dd className="inline">{info.payment.accountName}</dd></div><div><dt className="inline font-semibold">Nomor rekening: </dt><dd className="inline font-mono">{info.payment.accountNumber}</dd></div></dl> : <p>Rekening dan ketentuan pembayaran resmi belum diterbitkan. Jangan melakukan transfer berdasarkan informasi yang tidak dapat diverifikasi.</p>}
    {!paymentOnly && <>
      <h3 className="font-bold">Kontak &amp; Jam Layanan</h3>
      {info.contact.email ? <p>Email: <a href={`mailto:${info.contact.email}`} className="break-all underline">{info.contact.email}</a></p> : <p>Email layanan belum ditetapkan.</p>}
      {info.contact.phone && <p>Telepon: {info.contact.phone}</p>}
      <p>{info.contact.hours || 'Jam layanan belum ditetapkan.'}</p>
      <h3 className="font-bold">Masa Simpan Data</h3>
      <p className="whitespace-pre-line">{info.policies.dataRetention || 'Ketetapan masa simpan dokumen belum diterbitkan.'}</p>
    </>}
    {info.policies.cancellation && <p className="whitespace-pre-line"><strong>Pembatalan: </strong>{info.policies.cancellation}</p>}
    {info.policies.refund && <p className="whitespace-pre-line"><strong>Pengembalian dana: </strong>{info.policies.refund}</p>}
    {info.policies.reference && <p className="text-xs">Referensi ketetapan: {info.policies.reference}</p>}
    {!info.rentalOpen && <p className="font-semibold text-[#854D0E]">Pengajuan sewa publik belum dibuka.</p>}
  </section>;
}
