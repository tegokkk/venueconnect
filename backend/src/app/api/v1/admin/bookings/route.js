import { z } from 'zod';
import { bookingService } from '@/server/services/booking.service';
import { resolveSession } from '@/server/auth/session';
import { parsePagination } from '@/server/validations/pagination.validation';
import { ValidationError } from '@/server/errors';
import { successResponse, errorResponse } from '@/lib/api-response';

const statusSchema = z.enum([
  'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED', 'AWAITING_APPROVAL',
  'AWAITING_PAYMENT', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'EXPIRED'
]);
const statusGroupSchema = z.enum(['QUEUE', 'ACTIVE', 'HISTORY', 'CALENDAR', 'ALL']);
const handoverStageSchema = z.enum(['WAITING_HANDOVER', 'IN_USE', 'OVERDUE', 'RETURNED']);
const bookingTypeSchema = z.enum(['INTERNAL', 'RENTAL']);
const categorySchema = z.enum(['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM']);
const sortSchema = z.enum(['createdAt_desc', 'createdAt_asc', 'startsAt_asc', 'startsAt_desc']);

export async function GET(request) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']);
    const { searchParams } = new URL(request.url);
    const { page, pageSize } = parsePagination(searchParams);

    const rawStatus = searchParams.get('status');
    const status = rawStatus ? statusSchema.safeParse(rawStatus) : null;
    if (status && !status.success) throw new ValidationError('Invalid booking status filter');

    const rawStatusGroup = searchParams.get('statusGroup');
    const statusGroup = rawStatusGroup ? statusGroupSchema.safeParse(rawStatusGroup) : null;
    if (statusGroup && !statusGroup.success) throw new ValidationError('Invalid booking status group filter');

    const rawHandoverStage = searchParams.get('handoverStage');
    const handoverStage = rawHandoverStage ? handoverStageSchema.safeParse(rawHandoverStage) : null;
    if (handoverStage && !handoverStage.success) throw new ValidationError('Invalid handover stage filter');

    const rawBookingType = searchParams.get('bookingType');
    const bookingType = rawBookingType ? bookingTypeSchema.safeParse(rawBookingType) : null;
    if (bookingType && !bookingType.success) throw new ValidationError('Invalid booking type filter');

    const rawCategory = searchParams.get('category');
    const category = rawCategory ? categorySchema.safeParse(rawCategory) : null;
    if (category && !category.success) throw new ValidationError('Invalid applicant category filter');

    const rawBuildingId = searchParams.get('buildingId');
    const buildingId = rawBuildingId ? z.string().uuid().safeParse(rawBuildingId) : null;
    if (buildingId && !buildingId.success) throw new ValidationError('Invalid buildingId filter');

    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const rawSort = searchParams.get('sort');
    const sort = rawSort ? sortSchema.safeParse(rawSort) : null;
    if (sort && !sort.success) throw new ValidationError('Invalid sort parameter');

    const rawSearch = searchParams.get('search')?.trim();
    const search = rawSearch ? rawSearch.slice(0, 100) : undefined;

    const result = await bookingService.getAdminBookings(page, pageSize, {
      status: status?.data,
      statusGroup: statusGroup?.data,
      handoverStage: handoverStage?.data,
      bookingType: bookingType?.data,
      category: category?.data,
      buildingId: buildingId?.data,
      startDate,
      endDate,
      search,
      sort: sort?.data
    }, session.user);
    return successResponse(result.data, 200, result.meta);
  } catch (error) {
    return errorResponse(error);
  }
}
