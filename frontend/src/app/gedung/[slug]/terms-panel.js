'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBuildingTerms } from '@/lib/api-client';

export default function TermsPanel({ buildingId }) {
  const [terms, setTerms] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const requestTerms = useCallback(() => getBuildingTerms(buildingId), [buildingId]);

  useEffect(() => {
    let active = true;
    requestTerms()
      .then((response) => {
        if (active) setTerms(response?.success ? response.data : null);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestTerms]);

  const retry = () => {
    setLoading(true);
    setError(false);
    requestTerms()
      .then((response) => setTerms(response?.success ? response.data : null))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  if (loading) {
    return (
      <p role="status" className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm text-[#626A6C]">
        Memuat syarat penggunaan gedung…
      </p>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
        <p>Syarat penggunaan gagal dimuat.</p>
        <button
          type="button"
          onClick={retry}
          className="mt-2 inline-flex min-h-11 items-center rounded-full border border-[#991B1B]/30 bg-white px-4 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
        >
          Coba lagi
        </button>
      </div>
    );
  }
  if (terms?.termsAndConditions) {
    return <p className="whitespace-pre-line text-base leading-relaxed text-[#17191B]">{terms.termsAndConditions}</p>;
  }
  return (
    <div role="status" className="rounded-[16px] border border-[#854D0E]/25 bg-[#FEF3C7] p-4 text-sm text-[#854D0E]">
      <span className="mb-1 block font-semibold">Menunggu ketetapan dokumen tata tertib gedung</span>
      <span>
        Naskah syarat dan ketentuan khusus gedung ini sedang disiapkan oleh pengelola. Pastikan Anda menyiapkan surat permohonan resmi PDF saat mengajukan penggunaan ruang.
      </span>
    </div>
  );
}
