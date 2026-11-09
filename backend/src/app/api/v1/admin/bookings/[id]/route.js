import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { NotFoundError, ValidationError } from '@/server/errors';
import { toBookingDto } from '@/server/dto/booking.dto';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(request, { params }) {
  try {
    await resolveSession(request, ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new ValidationError('Booking id must be a UUID');
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            userType: true,
            accountCategory: true
          }
        },
        building: {
          select: {
            id: true,
            name: true,
            slug: true,
            capacity: true,
            location: true
          }
        },
        documents: { select: { id: true, fileName: true, fileSize: true, mimeType: true, createdAt: true } },
        payments: { orderBy: { createdAt: 'desc' } },
        usageHandover: true,
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: { name: true } } }
        }
      }
    });
    if (!booking) throw new NotFoundError('Booking not found');

    const [overlappingBookings, overlappingBlocks] = await Promise.all([
      prisma.booking.findMany({
        where: {
          id: { not: booking.id },
          buildingId: booking.buildingId,
          status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT', 'CONFIRMED'] },
          startsAt: { lt: booking.endsAt },
          endsAt: { gt: booking.startsAt }
        },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          publicReference: true,
          eventName: true,
          bookingType: true,
          status: true,
          startsAt: true,
          endsAt: true
        }
      }),
      prisma.buildingBlock.findMany({
        where: {
          buildingId: booking.buildingId,
          startsAt: { lt: booking.endsAt },
          endsAt: { gt: booking.startsAt }
        },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          reason: true,
          startsAt: true,
          endsAt: true
        }
      })
    ]);

    booking.scheduleConflicts = {
      hasConflict: overlappingBookings.length > 0 || overlappingBlocks.length > 0,
      overlappingBookings,
      overlappingBlocks
    };

    return successResponse(toBookingDto(booking));
  } catch (error) {
    return errorResponse(error);
  }
}
