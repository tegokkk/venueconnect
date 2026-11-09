import { bookingStatusLabels } from './booking-display';
import { formatDateTime } from './formatters';
import { formatCurrencyAmount } from './currency-format';

export const STATUS_LABELS = bookingStatusLabels;

export const CATEGORY_LABELS = {
  MAHASISWA: 'Mahasiswa Polinela',
  DOSEN_PEGAWAI: 'Dosen / Pegawai',
  UMUM: 'Penyewa Umum'
};

export const TYPE_LABELS = {
  INTERNAL: 'Peminjaman Internal',
  RENTAL: 'Penyewaan Umum'
};

export function formatWibDateTime(value) {
  return formatDateTime(value);
}

export function formatIDR(value) {
  return formatCurrencyAmount(value, 'IDR') || 'Rp 0';
}

