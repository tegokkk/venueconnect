import { createHash, randomUUID } from 'node:crypto';
import { prisma } from '@/server/db/prisma';
import { getServiceInfo } from '@/server/config/service-info';
import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { availabilityService } from './availability.service';
import { toBookingDto } from '@/server/dto/booking.dto';
import { recordAuditEvent } from './audit.service';
import { createNotificationSafely } from './notification.service';
import { lockBookingForUpdate } from '@/server/db/locks';
import { isApplicantCategoryAllowed } from '@/server/validations/applicant-category.validation';
import { phoneSchema } from '@/server/validations/phone.validation';
import { getOperatorAccessContext, getBookingCapabilities, pendingApprovalSelection } from '@/server/auth/operator-access';

export class BookingService {
  async getRentalQuote(buildingId, startsAtInput, endsAtInput) {
    const startsAt = new Date(startsAtInput);
    const endsAt = new Date(endsAtInput);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || startsAt <= new Date() || endsAt <= startsAt) {
      throw new ValidationError('A future start and a later end time are required');
    }
    const building = await prisma.building.findFirst({
      where: { id: buildingId, isActive: true, publicRentalEnabled: true }, select: { id: true }
    });
    if (!building) throw new NotFoundError('Building not found');
    const rate = await prisma.buildingRate.findFirst({
      where: {
        buildingId, isActive: true, isBookable: true, audienceType: 'EXTERNAL',
        validFrom: { lte: startsAt }, OR: [{ validUntil: null }, { validUntil: { gt: startsAt } }]
      },
      orderBy: [{ validFrom: 'desc' }, { id: 'asc' }]
    });
    if (!rate || (rate.maxDurationMinutes != null && endsAt.getTime() - startsAt.getTime() > rate.maxDurationMinutes * 60_000)) {
      throw new ValidationError('No bookable rate applies to the selected date and duration');
    }
    return {
      id: rate.id, name: rate.name, amount: rate.amount.toString(), currency: rate.currency,
      unit: rate.unit, maxDurationMinutes: rate.maxDurationMinutes, updatedAt: rate.updatedAt.toISOString()
    };
  }

  async getAdminOverview(actor) {
    const context = await getOperatorAccessContext(prisma, actor);
    const scoped = (where = {}) => ({ AND: [context.scope, where] });
    const now = new Date();
    const wibOffsetMs = 7 * 60 * 60 * 1000;
    const wibNow = new Date(now.getTime() + wibOffsetMs);
    const startOfTodayWib = new Date(
      Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate(), 0, 0, 0, 0) - wibOffsetMs
    );
    const endOfTodayWib = new Date(
      Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate(), 23, 59, 59, 999) - wibOffsetMs
    );

    const [
      grouped,
      groupedByType,
      handoverTodayCount,
      inUseCount,
      overdueReturnCount,
      upcomingBookings,
      attentionBookings,
      recentActivity
    ] = await Promise.all([
      prisma.booking.groupBy({
        by: ['status'],
        where: scoped(),
        _count: { _all: true }
      }),
      prisma.booking.groupBy({
        by: ['bookingType'],
        where: scoped({ status: { not: 'DRAFT' } }),
        _count: { _all: true }
      }),
      prisma.booking.count({
        where: scoped({
          status: 'CONFIRMED',
          startsAt: { lte: endOfTodayWib },
          endsAt: { gte: startOfTodayWib },
          usageHandover: { is: null }
        })
      }),
      prisma.booking.count({
        where: scoped({
          status: 'CONFIRMED',
          usageHandover: {
            is: {
              keyReturnedAt: null
            }
          }
        })
      }),
      prisma.booking.count({
        where: scoped({
          status: 'CONFIRMED',
          endsAt: { lt: now },
          OR: [
            { usageHandover: { is: null } },
            { usageHandover: { is: { keyReturnedAt: null } } }
          ]
        })
      }),
      prisma.booking.findMany({
        where: scoped({
          status: { in: ['CONFIRMED', 'AWAITING_PAYMENT', 'AWAITING_APPROVAL', 'SUBMITTED'] },
          endsAt: { gte: now }
        }),
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 6,
        select: {
          id: true,
          publicReference: true,
          bookingType: true,
          applicantCategory: true,
          eventName: true,
          startsAt: true,
          endsAt: true,
          status: true,
          building: { select: { id: true, name: true, slug: true } },
          requester: { select: { id: true, name: true, email: true } },
          usageHandover: { select: { keyGivenAt: true, keyReturnedAt: true } }
        }
      }),
      prisma.booking.findMany({
        where: scoped({
          OR: [
            { status: 'CONFIRMED', endsAt: { lt: now } },
            { status: 'SUBMITTED' },
            { status: 'UNDER_REVIEW' },
            { status: 'AWAITING_PAYMENT' }
          ]
        }),
        orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
        take: 6,
        select: {
          id: true,
          publicReference: true,
          bookingType: true,
          applicantCategory: true,
          eventName: true,
          startsAt: true,
          endsAt: true,
          status: true,
          paymentDueAt: true,
          building: { select: { id: true, name: true, slug: true } },
          requester: { select: { id: true, name: true, email: true } },
          usageHandover: { select: { keyGivenAt: true, keyReturnedAt: true } }
        }
      }),
      prisma.bookingStatusHistory.findMany({
        where: { booking: { is: context.scope } },
        orderBy: [{ createdAt: 'desc' }],
        take: 8,
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
          actor: { select: { name: true } },
          booking: {
            select: {
              id: true,
              publicReference: true,
              eventName: true,
              bookingType: true,
              building: { select: { name: true } }
            }
          }
        }
      })
    ]);

    const byStatus = Object.fromEntries(grouped.map(({ status, _count }) => [status, _count._all]));
    const byType = Object.fromEntries(groupedByType.map(({ bookingType, _count }) => [bookingType, _count._all]));

    const needsActionCount =
      (byStatus.SUBMITTED ?? 0) +
      (byStatus.UNDER_REVIEW ?? 0) +
      (byStatus.AWAITING_APPROVAL ?? 0);
    const activeTransactionsCount =
      (byStatus.CONFIRMED ?? 0) +
      (byStatus.AWAITING_PAYMENT ?? 0);

    return {
      total: grouped.reduce((sum, { _count }) => sum + _count._all, 0),
      byStatus,
      byType,
      needsActionCount,
      activeTransactionsCount,
      handoverTodayCount,
      inUseCount,
      overdueReturnCount,
      upcomingBookings,
      attentionBookings,
      recentActivity
    };
  }

  async getAdminBookingAnalytics(actor, options = {}, now = new Date()) {
    const context = await getOperatorAccessContext(prisma, actor);
    const rawPeriod = String(options.period || 'week').toLowerCase().trim();
    const periodMap = {
      week: 'week',
      perminggu: 'week',
      month: 'month',
      perbulan: 'month',
      year: 'year',
      pertahun: 'year'
    };
    const period = periodMap[rawPeriod];
    if (!period) {
      throw new ValidationError('Periode diagram tidak valid. Pilih Perminggu, Perbulan, atau Pertahun.');
    }

    const rawBuildingId = options.buildingId && options.buildingId !== 'ALL'
      ? String(options.buildingId).trim()
      : '';
    if (rawBuildingId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawBuildingId)) {
      throw new ValidationError('Filter gedung tidak valid.');
    }

    const buildings = await prisma.building.findMany({
      where: { AND: [context.buildingScope, { isActive: true }] },
      orderBy: [{ internalLoanEnabled: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        internalLoanEnabled: true,
        publicRentalEnabled: true
      }
    });

    const selectedBuilding = rawBuildingId
      ? buildings.find((b) => b.id === rawBuildingId) || null
      : null;
    if (rawBuildingId && !selectedBuilding) {
      throw new NotFoundError('Gedung tidak ditemukan atau di luar cakupan akses Anda.');
    }

    const wibOffsetMs = 7 * 60 * 60 * 1000;
    const wibNow = new Date(now.getTime() + wibOffsetMs);
    const currentYear = wibNow.getUTCFullYear();
    const currentMonth = wibNow.getUTCMonth();
    const currentDate = wibNow.getUTCDate();
    const wibMidnightToUtc = (year, month, day = 1) =>
      new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - wibOffsetMs);

    const monthShortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthFullNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const buckets = [];
    let periodLabel = '';

    if (period === 'week') {
      const dayOfWeek = wibNow.getUTCDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      for (let i = 7; i >= 0; i -= 1) {
        const start = wibMidnightToUtc(currentYear, currentMonth, currentDate + diffToMonday - i * 7);
        const end = wibMidnightToUtc(currentYear, currentMonth, currentDate + diffToMonday - (i - 1) * 7);
        const startWib = new Date(start.getTime() + wibOffsetMs);
        const endInclusiveWib = new Date(end.getTime() - 1000 + wibOffsetMs);
        const sDay = startWib.getUTCDate();
        const sMonth = startWib.getUTCMonth();
        const eDay = endInclusiveWib.getUTCDate();
        const eMonth = endInclusiveWib.getUTCMonth();
        const eYear = endInclusiveWib.getUTCFullYear();
        const sameMonth = sMonth === eMonth;
        const shortLabel = sameMonth
          ? `${sDay}–${eDay} ${monthShortNames[eMonth]}`
          : `${sDay} ${monthShortNames[sMonth]}–${eDay} ${monthShortNames[eMonth]}`;
        const fullLabel = sameMonth
          ? `${sDay} – ${eDay} ${monthFullNames[eMonth]} ${eYear}`
          : `${sDay} ${monthShortNames[sMonth]} – ${eDay} ${monthShortNames[eMonth]} ${eYear}`;
        buckets.push({
          key: start.toISOString().slice(0, 10),
          shortLabel,
          fullLabel,
          start,
          end
        });
      }
      periodLabel = `${buckets[0].shortLabel} – ${buckets[buckets.length - 1].fullLabel}`;
    } else if (period === 'month') {
      for (let m = 0; m < 12; m += 1) {
        const start = wibMidnightToUtc(currentYear, m, 1);
        const end = wibMidnightToUtc(currentYear, m + 1, 1);
        buckets.push({
          key: `${currentYear}-${String(m + 1).padStart(2, '0')}`,
          shortLabel: monthShortNames[m],
          fullLabel: `${monthFullNames[m]} ${currentYear}`,
          start,
          end
        });
      }
      periodLabel = `Januari – Desember ${currentYear}`;
    } else {
      const startYear = currentYear - 4;
      for (let y = startYear; y <= currentYear; y += 1) {
        const start = wibMidnightToUtc(y, 0, 1);
        const end = wibMidnightToUtc(y + 1, 0, 1);
        buckets.push({
          key: String(y),
          shortLabel: String(y),
          fullLabel: `Tahun ${y}`,
          start,
          end
        });
      }
      periodLabel = `Tahun ${startYear} – ${currentYear}`;
    }

    const rangeStart = buckets[0].start;
    const rangeEnd = buckets[buckets.length - 1].end;

    const includeDetails = Boolean(options.includeDetails);

    const allPeriodBookings = await prisma.booking.findMany({
      where: {
        AND: [
          context.scope,
          {
            status: { not: 'DRAFT' },
            createdAt: { gte: rangeStart, lt: rangeEnd }
          }
        ]
      },
      orderBy: includeDetails ? [{ createdAt: 'desc' }, { id: 'desc' }] : undefined,
      select: {
        id: true,
        buildingId: true,
        requesterId: true,
        bookingType: true,
        applicantCategory: true,
        status: true,
        createdAt: true,
        ...(includeDetails
          ? {
              publicReference: true,
              eventName: true,
              startsAt: true,
              endsAt: true,
              attendeeCount: true,
              building: { select: { id: true, name: true, slug: true } },
              requester: { select: { id: true, name: true, email: true, phone: true } }
            }
          : {})
      }
    });

    const filteredBookings = rawBuildingId
      ? allPeriodBookings.filter((b) => b.buildingId === rawBuildingId)
      : allPeriodBookings;

    const series = buckets.map((bucket) => {
      const startMs = bucket.start.getTime();
      const endMs = bucket.end.getTime();
      const inBucket = filteredBookings.filter((b) => {
        const t = new Date(b.createdAt).getTime();
        return t >= startMs && t < endMs;
      });
      const requesters = new Set(inBucket.map((b) => b.requesterId));
      let internalCount = 0;
      let rentalCount = 0;
      let confirmedCount = 0;
      for (const b of inBucket) {
        if (b.bookingType === 'INTERNAL') internalCount += 1;
        else if (b.bookingType === 'RENTAL') rentalCount += 1;
        if (b.status === 'CONFIRMED' || b.status === 'COMPLETED') confirmedCount += 1;
      }
      return {
        key: bucket.key,
        shortLabel: bucket.shortLabel,
        fullLabel: bucket.fullLabel,
        start: bucket.start.toISOString(),
        end: bucket.end.toISOString(),
        count: inBucket.length,
        internalCount,
        rentalCount,
        confirmedCount,
        uniqueRequesters: requesters.size
      };
    });

    const totalAllBuildings = allPeriodBookings.length;
    const byBuilding = buildings
      .map((building) => {
        const rows = allPeriodBookings.filter((b) => b.buildingId === building.id);
        const requesters = new Set(rows.map((b) => b.requesterId));
        let internalCount = 0;
        let rentalCount = 0;
        let confirmedCount = 0;
        for (const b of rows) {
          if (b.bookingType === 'INTERNAL') internalCount += 1;
          else if (b.bookingType === 'RENTAL') rentalCount += 1;
          if (b.status === 'CONFIRMED' || b.status === 'COMPLETED') confirmedCount += 1;
        }
        return {
          buildingId: building.id,
          name: building.name,
          slug: building.slug,
          internalLoanEnabled: building.internalLoanEnabled,
          publicRentalEnabled: building.publicRentalEnabled,
          count: rows.length,
          internalCount,
          rentalCount,
          confirmedCount,
          uniqueRequesters: requesters.size,
          percentage: totalAllBuildings > 0 ? Math.round((rows.length / totalAllBuildings) * 1000) / 10 : 0
        };
      })
      .sort((a, b) => b.count - a.count || Number(b.internalLoanEnabled) - Number(a.internalLoanEnabled) || a.name.localeCompare(b.name));

    const totalRequesters = new Set(filteredBookings.map((b) => b.requesterId));
    let totalInternal = 0;
    let totalRental = 0;
    let totalConfirmed = 0;
    let totalPending = 0;
    const byCategory = { MAHASISWA: 0, DOSEN_PEGAWAI: 0, UMUM: 0 };

    for (const b of filteredBookings) {
      if (b.bookingType === 'INTERNAL') totalInternal += 1;
      else if (b.bookingType === 'RENTAL') totalRental += 1;
      if (b.status === 'CONFIRMED' || b.status === 'COMPLETED') {
        totalConfirmed += 1;
      } else if (['SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT'].includes(b.status)) {
        totalPending += 1;
      }
      if (b.applicantCategory && Object.hasOwn(byCategory, b.applicantCategory)) {
        byCategory[b.applicantCategory] += 1;
      }
    }

    return {
      generatedAt: now.toISOString(),
      period,
      periodLabel,
      buildingId: rawBuildingId || 'ALL',
      selectedBuilding,
      range: {
        start: rangeStart.toISOString(),
        end: rangeEnd.toISOString(),
        timeZone: 'Asia/Jakarta'
      },
      totals: {
        totalBookings: filteredBookings.length,
        internalCount: totalInternal,
        rentalCount: totalRental,
        uniqueRequesters: totalRequesters.size,
        confirmedCount: totalConfirmed,
        pendingCount: totalPending,
        byCategory
      },
      series,
      byBuilding,
      buildings,
      ...(includeDetails ? { bookings: filteredBookings } : {})
    };
  }

  async getAdminBookings(page = 1, pageSize = 20, options = {}, actor) {
    const context = await getOperatorAccessContext(prisma, actor);
    const filterOptions = typeof options === 'string' ? { status: options } : options;
    const {
      status,
      statusGroup,
      handoverStage,
      bookingType,
      category,
      buildingId,
      startDate,
      endDate,
      search,
      sort = 'createdAt_desc'
    } = filterOptions;

    const skip = (page - 1) * pageSize;
    const now = new Date();

    let statusFilter;
    if (status) {
      statusFilter = status;
    } else if (statusGroup === 'ACTIVE') {
      statusFilter = { in: ['CONFIRMED', 'AWAITING_PAYMENT'] };
    } else if (statusGroup === 'HISTORY') {
      statusFilter = { in: ['COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED'] };
    } else if (statusGroup === 'CALENDAR') {
      statusFilter = {
        in: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED']
      };
    } else if (statusGroup === 'ALL') {
      statusFilter = { not: 'DRAFT' };
    } else {
      statusFilter = {
        in: ['SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT']
      };
    }

    let handoverWhere = {};
    if (handoverStage === 'WAITING_HANDOVER') {
      handoverWhere = {
        status: 'CONFIRMED',
        endsAt: { gte: now },
        usageHandover: { is: null }
      };
    } else if (handoverStage === 'IN_USE') {
      handoverWhere = {
        status: 'CONFIRMED',
        endsAt: { gte: now },
        usageHandover: { is: { keyReturnedAt: null } }
      };
    } else if (handoverStage === 'OVERDUE') {
      handoverWhere = {
        status: 'CONFIRMED',
        endsAt: { lt: now },
        OR: [
          { usageHandover: { is: null } },
          { usageHandover: { is: { keyReturnedAt: null } } }
        ]
      };
    } else if (handoverStage === 'RETURNED') {
      handoverWhere = {
        status: 'CONFIRMED',
        usageHandover: { is: { keyReturnedAt: { not: null } } }
      };
    }

    const parsedStartDate = startDate ? new Date(startDate) : null;
    const parsedEndDate = endDate ? new Date(endDate) : null;

    const andConditions = [];
    if (Object.keys(handoverWhere).length > 0) {
      andConditions.push(handoverWhere);
    }
    if (search) {
      andConditions.push({
        OR: [
          { publicReference: { contains: search, mode: 'insensitive' } },
          { eventName: { contains: search, mode: 'insensitive' } },
          { building: { name: { contains: search, mode: 'insensitive' } } },
          { requester: { name: { contains: search, mode: 'insensitive' } } },
          { requester: { email: { contains: search, mode: 'insensitive' } } }
        ]
      });
    }

    const where = {
      status: statusFilter,
      ...(bookingType ? { bookingType } : {}),
      ...(category ? { applicantCategory: category } : {}),
      ...(buildingId ? { buildingId } : {}),
      ...(parsedStartDate && Number.isFinite(parsedStartDate.getTime())
        ? { endsAt: { gte: parsedStartDate } }
        : {}),
      ...(parsedEndDate && Number.isFinite(parsedEndDate.getTime())
        ? { startsAt: { lte: parsedEndDate } }
        : {}),
      AND: [context.scope, ...andConditions]
    };

    let orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
    if (sort === 'createdAt_asc') {
      orderBy = [{ createdAt: 'asc' }, { id: 'asc' }];
    } else if (sort === 'startsAt_asc') {
      orderBy = [{ startsAt: 'asc' }, { id: 'asc' }];
    } else if (sort === 'startsAt_desc') {
      orderBy = [{ startsAt: 'desc' }, { id: 'desc' }];
    }

    const [rows, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: pageSize,
        orderBy,
        select: {
          id: true,
          buildingId: true,
          requesterId: true,
          approvalSteps: pendingApprovalSelection,
          publicReference: true,
          bookingType: true,
          applicantCategory: true,
          eventName: true,
          eventDescription: true,
          attendeeCount: true,
          requestedFacilities: true,
          startsAt: true,
          endsAt: true,
          status: true,
          paymentDueAt: true,
          rateSnapshot: true,
          createdAt: true,
          requester: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true
            }
          },
          building: {
            select: {
              id: true,
              name: true,
              slug: true,
              capacity: true
            }
          },
          documents: {
            select: {
              id: true,
              fileName: true,
              fileSize: true,
              mimeType: true,
              createdAt: true
            }
          },
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              amount: true,
              currency: true,
              reference: true,
              dueAt: true,
              verifiedAt: true,
              proofUploadedAt: true
            }
          },
          usageHandover: {
            select: {
              id: true,
              keyGivenAt: true,
              keyReturnedAt: true,
              conditionBefore: true,
              conditionAfter: true,
              notes: true
            }
          }
        }
      }),
      prisma.booking.count({ where })
    ]);
    return {
      data: rows.map((row) => ({
        ...row,
        approvalSteps: undefined,
        capabilities: getBookingCapabilities(context, row),
        payments: (row.payments ?? []).map((p) => ({
          ...p,
          amount: p.amount?.toString?.() ?? p.amount
        }))
      })),
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
    };
  }

  async createBooking(data, requesterId) {
    if (data.bookingType === 'RENTAL' && !getServiceInfo().rentalOpen) {
      throw new ConflictError('Pengajuan sewa publik belum dibuka. Informasi layanan resmi masih disiapkan pengelola.');
    }
    const contact = phoneSchema.safeParse(data.phone);
    if (!contact.success) throw new ValidationError('Nomor WhatsApp yang valid wajib disertakan dalam pengajuan.');
    const rawFacilityIds = Array.isArray(data?.requestedFacilityIds) ? data.requestedFacilityIds : [];
    const requestHash = data.requestKey
      ? createHash('sha256').update(JSON.stringify({ ...data, requestedFacilityIds: [...rawFacilityIds].sort() })).digest('hex')
      : null;
    const result = await prisma.$transaction(async (tx) => {
      const requester = await tx.user.findUnique({
        where: { id: requesterId },
        select: { id: true, isActive: true, userType: true, accountCategory: true }
      });
      if (!requester?.isActive) {
        throw new NotFoundError('Requester not found');
      }

      // Read mutable building eligibility only after taking the same lock used by
      // building updates, schedule blocks, and other bookings.
      await availabilityService.lockBuildingSchedule(data.buildingId, tx);
      if (data.requestKey) {
        const previous = await tx.booking.findUnique({
          where: { requesterId_requestKey: { requesterId, requestKey: data.requestKey } }
        });
        if (previous) {
          if (previous.requestHash !== requestHash) throw new ConflictError('Request key was already used for another application');
          return { booking: previous, created: false };
        }
      }
      const building = await tx.building.findUnique({
        where: { id: data.buildingId },
        select: { id: true, isActive: true, internalLoanEnabled: true, publicRentalEnabled: true, capacity: true }
      });
      if (!building?.isActive) {
        throw new NotFoundError('Building not found');
      }

      const startsAt = new Date(data.startsAt);
      const endsAt = new Date(data.endsAt);
      if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
        throw new ValidationError('Booking must have valid start and end times');
      }
      if (startsAt <= new Date()) {
        throw new ValidationError('Booking start time must be in the future');
      }
      if (building.capacity != null && data.attendeeCount != null && data.attendeeCount > building.capacity) {
        throw new ValidationError('Attendee count exceeds the building capacity', {
          capacity: building.capacity,
          attendeeCount: data.attendeeCount
        });
      }

      if (!isApplicantCategoryAllowed(requester, data.applicantCategory)) {
        throw new ValidationError('Applicant category is not assigned to this account');
      }
      const isPublicApplicant = data.applicantCategory === 'UMUM';
      if (data.bookingType !== (isPublicApplicant ? 'RENTAL' : 'INTERNAL')) {
        throw new ValidationError('Booking type does not match the applicant category');
      }
      if (data.bookingType === 'RENTAL' && !building.publicRentalEnabled) {
        throw new ValidationError('Public rental is not enabled for this building');
      }
      if (data.bookingType === 'INTERNAL' && !building.internalLoanEnabled) {
        throw new ValidationError('Internal loan is not enabled for this building');
      }

      const requestedFacilityIds = [...new Set(rawFacilityIds)];
      if (requestedFacilityIds.length !== rawFacilityIds.length) {
        throw new ValidationError('A facility can only be requested once');
      }
      const facilities = requestedFacilityIds.length ? await tx.buildingFacility.findMany({
        where: { buildingId: building.id, facilityId: { in: requestedFacilityIds } },
        select: { facilityId: true, detail: true, facility: { select: { name: true } } }
      }) : [];
      if (facilities.length !== requestedFacilityIds.length) {
        throw new ValidationError('Requested facilities must belong to the selected building');
      }
      const requestedFacilities = facilities.map(({ facilityId, detail, facility }) => ({
        id: facilityId, name: facility.name, detail
      }));

      const availability = await availabilityService.getAvailability(
        data.buildingId,
        startsAt,
        endsAt,
        tx
      );
      if (!availability.isAvailable) {
        throw new ConflictError('The requested time slot is not available');
      }

      let rateSnapshot = null;
      if (data.bookingType === 'RENTAL') {
        const rate = await tx.buildingRate.findFirst({
          where: {
            buildingId: building.id,
            isActive: true,
            isBookable: true,
            audienceType: 'EXTERNAL',
            validFrom: { lte: startsAt },
            OR: [{ validUntil: null }, { validUntil: { gt: startsAt } }]
          },
          orderBy: [{ validFrom: 'desc' }, { id: 'asc' }]
        });
        if (!rate) {
          throw new ValidationError('No active external rental rate applies to this building and booking time');
        }
        if (rate.maxDurationMinutes != null && endsAt.getTime() - startsAt.getTime() > rate.maxDurationMinutes * 60_000) {
          throw new ValidationError('Booking duration exceeds the selected rental rate limit');
        }
        const confirmation = data.rateConfirmation;
        if (process.env.NODE_ENV === 'production' && !confirmation) {
          throw new ValidationError('A current rental rate confirmation is required');
        }
        if (confirmation && (confirmation.id !== rate.id || confirmation.amount !== rate.amount.toString()
          || confirmation.updatedAt !== rate.updatedAt.toISOString())) {
          throw new ConflictError('Rental rate changed. Review the current quote before submitting again');
        }

        rateSnapshot = {
          id: rate.id,
          name: rate.name,
          amount: rate.amount.toString(),
          currency: rate.currency,
          unit: rate.unit,
          maxDurationMinutes: rate.maxDurationMinutes,
          audienceType: rate.audienceType,
          validFrom: rate.validFrom.toISOString(),
          validUntil: rate.validUntil?.toISOString() ?? null
        };
      }

      const initialStatus = data.applicantCategory === 'MAHASISWA' ? 'DRAFT' : 'SUBMITTED';
      const publicReference = `BK-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;

      await tx.user.update({ where: { id: requesterId }, data: { phone: contact.data } });

      const booking = await tx.booking.create({
        data: {
          publicReference,
          requesterId,
          buildingId: data.buildingId,
          bookingType: data.bookingType,
          applicantCategory: data.applicantCategory,
          eventName: data.eventName,
          eventDescription: data.eventDescription,
          requestedFacilities,
          requestKey: data.requestKey,
          requestHash,
          startsAt,
          endsAt,
          attendeeCount: data.attendeeCount,
          status: initialStatus,
          rateSnapshot
        }
      });

      if (initialStatus === 'SUBMITTED') {
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            actorId: requesterId,
            fromStatus: 'DRAFT',
            toStatus: initialStatus,
            note: 'Booking submitted'
          }
        });
      }

      await recordAuditEvent(tx, {
        actorId: requesterId,
        action: initialStatus === 'DRAFT' ? 'booking.draft_created' : 'booking.submitted',
        entityType: 'Booking',
        entityId: booking.id,
        metadata: {
          fromStatus: initialStatus === 'DRAFT' ? null : 'DRAFT',
          toStatus: initialStatus,
          bookingType: booking.bookingType
        }
      });

      return { booking, created: true };
    });

    const { booking, created } = result;
    if (created && booking.status === 'SUBMITTED') {
      await createNotificationSafely({
        userId: requesterId,
        type: 'BOOKING_SUBMITTED',
        title: 'Pengajuan tercatat',
        body: `Pengajuan ${booking.publicReference} sudah diterima untuk ditinjau.`,
        resourceType: 'Booking',
        resourceId: booking.id
      });
    }

    return toBookingDto(booking);
  }

  async submitDraftBooking(bookingId, requesterId) {
    const { booking, submittedNow } = await prisma.$transaction(async (tx) => {
      await lockBookingForUpdate(bookingId, tx);
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { requester: { select: { isActive: true, phone: true } }, building: { select: { isActive: true } } }
      });
      if (!existing || existing.requesterId !== requesterId) {
        throw new NotFoundError('Booking not found');
      }
      if (!existing.requester.isActive || !existing.building.isActive) {
        throw new ConflictError('Requester and building must remain active');
      }
      if (existing.applicantCategory !== 'MAHASISWA') {
        throw new ConflictError('Only a student draft can be submitted through this route');
      }
      if (existing.status !== 'DRAFT') {
        const alreadySubmitted = await tx.bookingStatusHistory.findFirst({
          where: { bookingId, fromStatus: 'DRAFT', toStatus: 'SUBMITTED' },
          select: { id: true }
        });
        if (alreadySubmitted) return { booking: existing, submittedNow: false };
        throw new ConflictError('Only a student draft can be submitted through this route');
      }
      if (existing.startsAt <= new Date()) {
        throw new ConflictError('The booking start time has passed');
      }
      if (!phoneSchema.safeParse(existing.requester.phone).success) {
        throw new ValidationError('Lengkapi nomor WhatsApp yang valid di Profil & Identitas sebelum mengirim pengajuan.');
      }
      const documentCount = await tx.bookingDocument.count({ where: { bookingId } });
      if (documentCount !== 1) {
        throw new ValidationError('One student PDF is required before submission');
      }
      await availabilityService.lockBuildingSchedule(existing.buildingId, tx);
      const building = await tx.building.findUnique({
        where: { id: existing.buildingId },
        select: { isActive: true, internalLoanEnabled: true }
      });
      if (!building?.isActive || !building.internalLoanEnabled) {
        throw new ConflictError('The building is no longer available for internal loan');
      }
      const availability = await availabilityService.getAvailability(
        existing.buildingId,
        existing.startsAt,
        existing.endsAt,
        tx
      );
      if (!availability.isAvailable) {
        throw new ConflictError('The requested time slot is no longer available');
      }
      const updated = await tx.booking.update({ where: { id: bookingId }, data: { status: 'SUBMITTED' } });
      await tx.bookingStatusHistory.create({
        data: { bookingId, actorId: requesterId, fromStatus: 'DRAFT', toStatus: 'SUBMITTED', note: 'Student booking submitted with required PDF' }
      });
      await recordAuditEvent(tx, {
        actorId: requesterId,
        action: 'booking.submitted',
        entityType: 'Booking',
        entityId: bookingId,
        metadata: { fromStatus: 'DRAFT', toStatus: 'SUBMITTED', applicantCategory: 'MAHASISWA' }
      });
      return { booking: updated, submittedNow: true };
    });

    if (submittedNow) await createNotificationSafely({
      userId: requesterId,
      type: 'BOOKING_SUBMITTED',
      title: 'Pengajuan tercatat',
      body: `Pengajuan ${booking.publicReference} sudah diterima untuk ditinjau.`,
      resourceType: 'Booking',
      resourceId: booking.id
    });
    return toBookingDto(booking);
  }

  async getBookings(requesterId, page = 1, pageSize = 20, statuses = [], search = '') {
    const skip = (page - 1) * pageSize;
    const where = {
      requesterId,
      ...(statuses.length ? { status: { in: statuses } } : {}),
      ...(search ? {
        OR: [
          { publicReference: { contains: search, mode: 'insensitive' } },
          { eventName: { contains: search, mode: 'insensitive' } },
          { building: { name: { contains: search, mode: 'insensitive' } } }
        ]
      } : {})
    };
    
    const [data, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          building: { select: { name: true, slug: true } },
          documents: { select: { id: true, fileName: true, fileSize: true, mimeType: true, createdAt: true } },
          statusHistory: { orderBy: { createdAt: 'asc' } }
        }
      }),
      prisma.booking.count({ where })
    ]);

    return {
      data: data.map(toBookingDto),
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  }

  async getRequesterBookingSummary(requesterId) {
    const grouped = await prisma.booking.groupBy({
      by: ['status'],
      where: { requesterId },
      _count: { _all: true }
    });
    const counts = Object.fromEntries(grouped.map(({ status, _count }) => [status, _count._all]));
    return {
      total: Object.values(counts).reduce((sum, count) => sum + count, 0),
      pending: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT'].reduce((sum, status) => sum + (counts[status] ?? 0), 0),
      needsAction: ['DRAFT', 'REVISION_REQUESTED', 'AWAITING_PAYMENT'].reduce((sum, status) => sum + (counts[status] ?? 0), 0),
      confirmed: counts.CONFIRMED ?? 0,
      completed: counts.COMPLETED ?? 0,
      rejected: counts.REJECTED ?? 0,
      cancelled: (counts.CANCELLED ?? 0) + (counts.EXPIRED ?? 0),
      byStatus: counts
    };
  }

  async reviseStudentBooking(bookingId, requesterId, data) {
    const result = await prisma.$transaction(async (tx) => {
      await lockBookingForUpdate(bookingId, tx);
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          requester: { select: { isActive: true, phone: true } },
          building: { select: { isActive: true, capacity: true } }
        }
      });
      if (!existing || existing.requesterId !== requesterId) {
        throw new NotFoundError('Booking not found');
      }
      if (existing.status !== 'REVISION_REQUESTED' || existing.applicantCategory !== 'MAHASISWA') {
        throw new ConflictError('Only a student booking awaiting revision can be resubmitted');
      }
      if (!phoneSchema.safeParse(existing.requester.phone).success) {
        throw new ValidationError('Lengkapi nomor WhatsApp yang valid di Profil & Identitas sebelum mengirim ulang pengajuan.');
      }
      if (!existing.requester.isActive || !existing.building.isActive) {
        throw new ConflictError('Requester and building must remain active');
      }
      const startsAt = data.startsAt ? new Date(data.startsAt) : existing.startsAt;
      const endsAt = data.endsAt ? new Date(data.endsAt) : existing.endsAt;
      const attendeeCount = data.attendeeCount === undefined ? existing.attendeeCount : data.attendeeCount;
      if (startsAt <= new Date() || endsAt <= startsAt) {
        throw new ValidationError('Revised booking times must be valid and in the future');
      }
      if (attendeeCount != null && existing.building.capacity != null && attendeeCount > existing.building.capacity) {
        throw new ValidationError('Attendee count exceeds the building capacity');
      }
      const documentCount = await tx.bookingDocument.count({ where: { bookingId } });
      if (documentCount !== 1) {
        throw new ValidationError('One student PDF is required before resubmission');
      }
      await availabilityService.lockBuildingSchedule(existing.buildingId, tx);
      const building = await tx.building.findUnique({
        where: { id: existing.buildingId },
        select: { isActive: true, internalLoanEnabled: true, capacity: true }
      });
      if (!building?.isActive || !building.internalLoanEnabled) {
        throw new ConflictError('The building is no longer available for internal loan');
      }
      if (attendeeCount != null && building.capacity != null && attendeeCount > building.capacity) {
        throw new ValidationError('Attendee count exceeds the building capacity');
      }
      const availability = await availabilityService.getAvailability(existing.buildingId, startsAt, endsAt, tx);
      if (!availability.isAvailable) {
        throw new ConflictError('The requested time slot is no longer available');
      }
      const updated = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'SUBMITTED',
          eventName: data.eventName ?? existing.eventName,
          eventDescription: data.eventDescription === undefined ? existing.eventDescription : data.eventDescription,
          startsAt,
          endsAt,
          attendeeCount
        }
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          actorId: requesterId,
          fromStatus: 'REVISION_REQUESTED',
          toStatus: 'SUBMITTED',
          note: data.note || 'Student booking resubmitted after revision'
        }
      });
      await recordAuditEvent(tx, {
        actorId: requesterId,
        action: 'booking.revised',
        entityType: 'Booking',
        entityId: bookingId,
        metadata: { fromStatus: 'REVISION_REQUESTED', toStatus: 'SUBMITTED' }
      });
      const operators = await tx.user.findMany({
        where: { isActive: true, roles: { some: { role: { name: 'ADMIN' } } } },
        select: { id: true }
      });
      return { booking: updated, operatorIds: operators.map(({ id }) => id) };
    });

    await Promise.all(result.operatorIds.map((userId) => createNotificationSafely({
      userId,
      type: 'BOOKING_REVISED',
      title: 'Pengajuan diperbaiki',
      body: `Pengajuan ${result.booking.publicReference} siap ditinjau kembali.`,
      resourceType: 'Booking',
      resourceId: result.booking.id
    })));
    await createNotificationSafely({
      userId: requesterId,
      type: 'BOOKING_SUBMITTED',
      title: 'Perbaikan pengajuan terkirim',
      body: `Perbaikan pengajuan ${result.booking.publicReference} sudah diterima.`,
      resourceType: 'Booking',
      resourceId: result.booking.id
    });
    return toBookingDto(result.booking);
  }

  async cancelBooking(bookingId, requesterId, reason = '') {
    const booking = await prisma.$transaction(async (tx) => {
      await lockBookingForUpdate(bookingId, tx);
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        select: { id: true, requesterId: true, publicReference: true, status: true }
      });

      // Hide records owned by another requester in the same way as missing records.
      if (!existing || existing.requesterId !== requesterId) {
        throw new NotFoundError('Booking not found');
      }

      const cancellableStatuses = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED'];
      if (!cancellableStatuses.includes(existing.status)) {
        throw new ConflictError('This booking can no longer be cancelled by the requester');
      }

      const updated = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'CANCELLED',
          cancellationReason: reason || null,
          cancelledAt: new Date()
        }
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          actorId: requesterId,
          fromStatus: existing.status,
          toStatus: 'CANCELLED',
          note: reason || 'Cancelled by requester'
        }
      });

      await recordAuditEvent(tx, {
        actorId: requesterId,
        action: 'booking.cancelled',
        entityType: 'Booking',
        entityId: bookingId,
        metadata: { fromStatus: existing.status, toStatus: 'CANCELLED' }
      });

      return { booking: updated, publicReference: existing.publicReference };
    });

    await createNotificationSafely({
      userId: requesterId,
      type: 'BOOKING_CANCELLED',
      title: 'Pengajuan dibatalkan',
      body: `Pengajuan ${booking.publicReference} berhasil dibatalkan.`,
      resourceType: 'Booking',
      resourceId: booking.booking.id
    });

    return booking.booking;
  }
}

export const bookingService = new BookingService();
