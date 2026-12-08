'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building, Calendar } from 'lucide-react';

import AvailabilityCalendar from '@/app/jadwal/availability-calendar';
import { Button } from '@/components/ui/button';

export default function HomeCalendarPreview({ buildings = [] }) {
  const [selectedBuildingId, setSelectedBuildingId] = useState(() => buildings[0]?.id ?? '');
  const selectedBuilding = buildings.find((item) => item.id === selectedBuildingId) ?? buildings[0] ?? null;

  const calendarPurpose = selectedBuilding && !selectedBuilding.internalLoanEnabled && selectedBuilding.publicRentalEnabled
    ? 'rental'
    : 'loan';

  return (
    <section
      id="jadwal"
      className="scroll-mt-24 mx-auto mt-20 max-w-[1280px] px-4 sm:mt-28 sm:px-6 lg:px-8"
      aria-labelledby="calendar-title"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F2EE] px-3 py-1 text-xs font-semibold text-[#173B32]">
            <Calendar size={13} aria-hidden="true" />
            <span>Ketersediaan Waktu (WIB)</span>
          </span>
          <h2
            id="calendar-title"
            className="mt-3 text-[26px] font-bold tracking-[-0.025em] text-[#17191B] sm:text-[34px]"
          >
            Pratinjau Kalender Ketersediaan
          </h2>
          <p className="mt-1.5 max-w-lg text-sm text-[#626A6C]">
            Pilih gedung untuk memeriksa slot waktu kosong sebelum membuat pengajuan. Identitas pemohon tidak ditampilkan demi privasi.
          </p>
        </div>

        {selectedBuilding && (
          <Button asChild variant="outline">
            <Link
              href={`/jadwal?gedung=${encodeURIComponent(selectedBuilding.id)}&purpose=${calendarPurpose}`}
              className="inline-flex items-center gap-2"
            >
              <span>Buka Kalender Lengkap</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      {selectedBuilding ? (
        <div className="rounded-[22px] border border-[#E1E5E1] bg-white p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 border-b border-[#EAECE9] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="home-calendar-building"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#17191B]"
              >
                <Building size={16} className="text-[#245C4D]" aria-hidden="true" />
                <span>Menampilkan jadwal untuk:</span>
              </label>
              <select
                id="home-calendar-building"
                value={selectedBuilding.id}
                onChange={(event) => setSelectedBuildingId(event.target.value)}
                className="min-h-11 rounded-full border border-[#D9DFD9] bg-[#F4F5F2] px-4 py-2 text-sm font-semibold text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D]"
              >
                {buildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </select>
            </div>

            <Link
              href={`/gedung/${encodeURIComponent(selectedBuilding.slug)}`}
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[#245C4D] hover:underline"
            >
              <span>Lihat Detail &amp; Tarif {selectedBuilding.name}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <AvailabilityCalendar
            key={selectedBuilding.id}
            buildingId={selectedBuilding.id}
            buildingSlug={selectedBuilding.slug}
            purpose={calendarPurpose}
          />
        </div>
      ) : (
        <div className="rounded-[20px] border border-[#E1E5E1] bg-white p-8 text-center text-sm text-[#626A6C]">
          Pilih salah satu gedung pada katalog di atas untuk memeriksa kalender ketersediaan.
        </div>
      )}
    </section>
  );
}
