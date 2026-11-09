import { formatDateTime } from './formatters';

export const bookingStatusLabels = {
  DRAFT: 'Draf',
  SUBMITTED: 'Terkirim',
  UNDER_REVIEW: 'Sedang diperiksa',
  REVISION_REQUESTED: 'Perlu perbaikan',
  AWAITING_APPROVAL: 'Menunggu persetujuan',
  AWAITING_PAYMENT: 'Disetujui, menunggu pembayaran',
  CONFIRMED: 'Disetujui',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  EXPIRED: 'Kedaluwarsa',
  COMPLETED: 'Selesai'
};

export function getBookingStatusLabel(status) {
  return bookingStatusLabels[status] ?? 'Status belum diketahui';
}

export function getBookingStatusClass(status) {
  if (status === 'CONFIRMED') return 'bg-[#DCFCE7] text-[#166534] border border-[#166534]/20';
  if (status === 'REJECTED') return 'bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]/20';
  if (['DRAFT', 'CANCELLED', 'EXPIRED', 'COMPLETED'].includes(status)) {
    return 'bg-[#E5E7EB] text-[#374151] border border-[#374151]/15';
  }
  if (['SUBMITTED', 'AWAITING_PAYMENT', 'AWAITING_APPROVAL', 'REVISION_REQUESTED'].includes(status)) {
    return 'bg-[#FEF3C7] text-[#854D0E] border border-[#854D0E]/20';
  }
  return 'bg-[#DBEAFE] text-[#1E40AF] border border-[#1E40AF]/20';
}

export function getBookingNextStepCopy(status) {
  switch (status) {
    case 'DRAFT':
      return {
        title: 'Lengkapi draf pengajuan',
        description: 'Periksa kembali jadwal, rincian kegiatan, dan dokumen pendukung sebelum dikirim ke Subbagian Rumah Tangga.'
      };
    case 'SUBMITTED':
      return {
        title: 'Menunggu pemeriksaan berkas oleh tim rumah tangga',
        description: 'Pengajuan Anda sudah tercatat. Pastikan surat permohonan PDF telah terunggah agar pemeriksaan administrasi dapat segera dimulai.'
      };
    case 'UNDER_REVIEW':
      return {
        title: 'Berkas dan jadwal sedang diperiksa',
        description: 'Tim Subbagian Rumah Tangga sedang memeriksa kelengkapan dokumen serta kesesuaian jadwal ruang.'
      };
    case 'REVISION_REQUESTED':
      return {
        title: 'Tindakan diperlukan: perbaiki pengajuan',
        description: 'Baca alasan catatan revisi di bawah, unggah ulang dokumen yang diminta, lalu kirim ulang pengajuan Anda.'
      };
    case 'AWAITING_APPROVAL':
      return {
        title: 'Menunggu keputusan pejabat berwenang',
        description: 'Pemeriksaan berkas awal telah selesai dan pengajuan sedang menunggu keputusan persetujuan akhir.'
      };
    case 'AWAITING_PAYMENT':
      return {
        title: 'Tindakan diperlukan: unggah bukti pembayaran sewa',
        description: 'Pengajuan sewa telah disetujui. Unggah bukti pembayaran sebelum batas waktu agar jadwal ruang dikunci untuk kegiatan Anda.'
      };
    case 'CONFIRMED':
      return {
        title: 'Pengajuan disetujui dan jadwal terkunci',
        description: 'Unduh surat izin atau bukti persetujuan resmi, lalu tunjukkan kepada petugas gedung saat serah-terima ruang (check-in).'
      };
    case 'REJECTED':
      return {
        title: 'Pengajuan tidak dapat disetujui',
        description: 'Periksa alasan penolakan pada riwayat keputusan. Anda dapat mengajukan jadwal atau ruang lain melalui katalog gedung.'
      };
    case 'CANCELLED':
      return {
        title: 'Pengajuan telah dibatalkan',
        description: 'Slot jadwal dari pengajuan ini telah dilepas kembali. Buat pengajuan baru bila kegiatan masih direncanakan.'
      };
    case 'EXPIRED':
      return {
        title: 'Pengajuan melewati batas waktu tindak lanjut',
        description: 'Masa tunggu revisi atau pembayaran telah berakhir. Silakan buat pengajuan baru bila masih membutuhkan ruang.'
      };
    case 'COMPLETED':
      return {
        title: 'Penggunaan ruang telah selesai',
        description: 'Terima kasih telah mengikuti prosedur peminjaman dan serah-terima fasilitas kampus Polinela.'
      };
    default:
      return {
        title: 'Pantau perkembangan pengajuan',
        description: 'Periksa rincian status dan riwayat pemeriksaan di halaman ini secara berkala.'
      };
  }
}

export function formatBookingDate(value) {
  return formatDateTime(value);
}
