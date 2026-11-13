'use client';

import { useEffect, useState } from 'react';
import { ApiRequestError, getAdminUsageHistory } from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import { Button } from '@/components/ui/button';

const actionLabels = {
  'usage.keys_handed_over': 'Kunci diserahkan',
  'usage.keys_returned': 'Kunci dikembalikan',
  'booking.completed': 'Penggunaan diselesaikan'
};

function messageFor(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Riwayat hanya tersedia bagi ADMIN atau petugas yang ditugaskan.';
  }
  return error instanceof Error ? error.message : 'Riwayat petugas gagal dimuat.';
}

export default function UsageHistoryPanel() {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getAdminUsageHistory({ page, pageSize: 20 })
      .then((result) => {
        if (cancelled) return;
        if (page > 1 && result.data?.length === 0) {
          setPage(page - 1);
          return;
        }
        setRows(result.data ?? []);
        setMeta(result.meta ?? null);
      })
      .catch((loadError) => { if (!cancelled) setError(messageFor(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, reloadKey]);

  const reload = () => {
    setLoading(true);
    setError('');
    setReloadKey((value) => value + 1);
  };

  const changePage = (nextPage) => {
    setLoading(true);
    setError('');
    setPage(nextPage);
  };

  return (
    <section aria-labelledby="usage-history-title" className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:px-5 sm:py-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5E1] pb-3">
        <div>
          <h2 id="usage-history-title" className="text-base font-bold text-[#17191B]">Riwayat Tindakan Petugas</h2>
          <p className="mt-0.5 text-xs text-[#626A6C]">Catatan serah-terima, pengembalian, dan penyelesaian penggunaan ruang.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={reload} disabled={loading} className="rounded-lg text-xs">Muat Ulang</Button>
      </header>
      {loading ? <p role="status" className="rounded-xl border border-[#E1E5E1] bg-white p-4 text-xs text-[#626A6C]">Memuat riwayat petugas…</p> : error ? (
        <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#991B1B]">{error}</p>
      ) : rows.length === 0 ? (
        <p role="status" className="rounded-xl border border-[#E1E5E1] bg-[#F4F5F2]/40 p-5 text-center text-xs text-[#626A6C]">Belum ada tindakan penggunaan yang tercatat.</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-[#E1E5E1] bg-white p-3.5">
              <h3 className="font-bold text-xs text-[#17191B]">
                <span className="font-mono tracking-tight text-[#245C4D] whitespace-nowrap">{row.publicReference}</span> · <span>{row.buildingName}</span>
              </h3>
              <p className="mt-0.5 text-[11px] text-[#626A6C]">{row.keyGivenAt ? `Diserahkan ${formatDateTime(row.keyGivenAt)} · ${row.keyReturnedAt ? `Dikembalikan ${formatDateTime(row.keyReturnedAt)}` : 'Belum dikembalikan'}` : 'Tanpa catatan serah-terima'} · {row.bookingStatus === 'COMPLETED' ? 'Selesai' : 'Terkonfirmasi'}</p>
              <ol className="mt-2 space-y-1 border-l-2 border-[#E1E5E1] pl-2.5 text-[11px] text-[#3B4042]">
                {row.actions.map((event, index) => (
                  <li key={`${event.action}-${event.createdAt}-${index}`}>
                    <span className="font-semibold text-[#17191B]">{actionLabels[event.action] ?? 'Tindakan dicatat'}</span> · {formatDateTime(event.createdAt)} (WIB) · {event.actorName}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && meta?.totalPages > 1 && (
        <nav aria-label="Halaman riwayat petugas" className="flex items-center justify-center gap-2 border-t border-[#E1E5E1] pt-3">
          <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => changePage(page - 1)} className="rounded-lg text-xs">Sebelumnya</Button>
          <span className="text-xs text-[#626A6C]">Halaman {meta.page} dari {meta.totalPages}</span>
          <Button type="button" size="sm" variant="outline" disabled={page >= meta.totalPages} onClick={() => changePage(page + 1)} className="rounded-lg text-xs">Berikutnya</Button>
        </nav>
      )}
    </section>
  );
}
