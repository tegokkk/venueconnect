import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { resolveSession } from '@/server/auth/session';
import { NotFoundError, ValidationError } from '@/server/errors';
import { toBookingDto } from '@/server/dto/booking.dto';
import { successResponse, errorResponse } from '@/lib/api-response';
import { getOperatorAccessContext, getBookingCapabilities, pendingApprovalSelection } from '@/server/auth/operator-access';

export async function GET(request, { params }) {
  try {
    const session = await resolveSession(request, ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']);
    const context = await getOperatorAccessContext(prisma, session.user);
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new ValidationError('Booking id must be a UUID');
    }

    const booking = await prisma.booking.findFirst({
      where: { AND: [{ id }, context.scope] },
      include: {
        approvalSteps: pendingApprovalSelection,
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

    const overlap = {
      id: { not: booking.id }, buildingId: booking.buildingId,
      status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_APPROVAL', 'AWAITING_PAYMENT', 'CONFIRMED'] },
      startsAt: { lt: booking.endsAt }, endsAt: { gt: booking.startsAt }
    };
    const [overlappingBookings, overlappingBlocks, overlapCount] = await Promise.all([
      prisma.booking.findMany({
        where: {
          AND: [overlap, context.scope]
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
      }),
      prisma.booking.count({ where: overlap })
    ]);

    booking.scheduleConflicts = {
      hasConflict: overlapCount > 0 || overlappingBlocks.length > 0,
      hasRestrictedConflicts: overlapCount > overlappingBookings.length,
      overlappingBookings,
      overlappingBlocks
    };
    booking.capabilities = getBookingCapabilities(context, booking);

    return successResponse(toBookingDto(booking));
  } catch (error) {
    return errorResponse(error);
  }
}
