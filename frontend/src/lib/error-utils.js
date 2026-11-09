import { ApiRequestError } from './api-client';

export function formatErrorMessage(error, fallback = 'Terjadi kesalahan saat memproses permintaan.') {
  if (!error) return fallback;
  if (error instanceof ApiRequestError) {
    if (error.status === 401) {
      return 'Sesi masuk Anda tidak ditemukan atau telah berakhir. Silakan masuk kembali.';
    }
    if (error.status === 403) {
      return 'Akun Anda tidak memiliki wewenang untuk menjalankan tindakan ini.';
    }
    return error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

