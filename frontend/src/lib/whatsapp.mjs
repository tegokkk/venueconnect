export const WHATSAPP_HELP = 'Gunakan nomor WhatsApp aktif, contoh 081234567890 atau +6281234567890.';
export const WHATSAPP_ERROR = 'Masukkan nomor WhatsApp yang valid (8–15 digit, termasuk kode negara).';

export function normalizeWhatsApp(value) {
  if (typeof value !== 'string' || value.length > 40 || !/^\+?[\d\s().-]+$/.test(value.trim())) return '';
  let digits = value.replace(/[^\d]/g, '');
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  return /^[1-9]\d{7,14}$/.test(digits) ? '+' + digits : '';
}
