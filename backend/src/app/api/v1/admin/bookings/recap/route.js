import { bookingService } from '@/server/services/booking.service';
import { resolveSession } from '@/server/auth/session';
import { generateRecapPdf } from '@/server/reports/recap-pdf';
import { generateRecapXlsx } from '@/server/reports/recap-xlsx';
import { ValidationError } from '@/server/errors';
import { successResponse, errorResponse } from '@/lib/api-response';

const PERIOD_FILE_TAG = {
  week: 'perminggu',
  month: 'perbulan',
  year: 'pertahun'
};

function safeFilenameSegment(value) {
  return String(value || 'seluruh-gedung')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'seluruh-gedung';
}

function wibDateStamp(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
    .format(date)
    .replace(/-/g, '');
}

export async function GET(request) {
  try {
    const session = await resolveSession(request, [
      'ADMIN',
      'APPROVER',
      'PAYMENT_VERIFIER',
      'BUILDING_OFFICER'
    ]);
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'week';
    const buildingId = searchParams.get('buildingId') || 'ALL';
    const rawFormat = (searchParams.get('format') || 'json').toLowerCase().trim();

    if (!['json', 'pdf', 'xlsx', 'excel'].includes(rawFormat)) {
      throw new ValidationError('Format rekap tidak didukung. Gunakan pdf, xlsx, atau json.');
    }

    const recap = await bookingService.getAdminBookingAnalytics(session.user, {
      period,
      buildingId,
      includeDetails: true
    });

    if (rawFormat === 'json') {
      const response = successResponse(recap);
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }

    const scopeSlug = recap.selectedBuilding
      ? safeFilenameSegment(recap.selectedBuilding.slug || recap.selectedBuilding.name)
      : 'seluruh-gedung';
    const periodSlug = PERIOD_FILE_TAG[recap.period] || recap.period;
    const stamp = wibDateStamp();
    const encoding = (searchParams.get('encoding') || '').toLowerCase().trim();

    if (rawFormat === 'pdf') {
      const pdfBuffer = generateRecapPdf(recap);
      const filename = `rekap-peminjaman-${scopeSlug}-${periodSlug}-${stamp}.pdf`;
      if (encoding === 'base64') {
        const response = successResponse({
          filename,
          mimeType: 'application/pdf',
          size: pdfBuffer.length,
          base64: pdfBuffer.toString('base64')
        });
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
      }
      return new Response(pdfBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    }

    const xlsxBuffer = generateRecapXlsx(recap);
    const filename = `rekap-peminjaman-${scopeSlug}-${periodSlug}-${stamp}.xlsx`;
    if (encoding === 'base64') {
      const response = successResponse({
        filename,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: xlsxBuffer.length,
        base64: xlsxBuffer.toString('base64')
      });
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }
    return new Response(xlsxBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}
