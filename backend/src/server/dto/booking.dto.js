import { toPaymentDto } from './payment.dto';

export function toBookingDto(booking) {
  return {
    id: booking.id,
    capabilities: booking.capabilities ?? undefined,
    publicReference: booking.publicReference,
    bookingType: booking.bookingType,
    applicantCategory: booking.applicantCategory,
    eventName: booking.eventName,
    eventDescription: booking.eventDescription,
    requestedFacilities: booking.requestedFacilities ?? [],
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    attendeeCount: booking.attendeeCount,
    status: booking.status,
    paymentDueAt: booking.paymentDueAt,
    rateSnapshot: booking.rateSnapshot,
    cancellationReason: booking.cancellationReason ?? null,
    cancelledAt: booking.cancelledAt ?? null,
    createdAt: booking.createdAt,
    requester: booking.requester
      ? {
          id: booking.requester.id,
          name: booking.requester.name,
          email: booking.requester.email,
          phone: booking.requester.phone ?? null,
          userType: booking.requester.userType ?? null,
          accountCategory: booking.requester.accountCategory ?? null
        }
      : undefined,
    documents: (booking.documents ?? []).map(({ id, fileName, fileSize, mimeType, createdAt }) => ({
      id, fileName, fileSize, mimeType, createdAt
    })),
    payments: (booking.payments ?? []).map(toPaymentDto),
    building: booking.building
      ? {
          id: booking.building.id,
          name: booking.building.name,
          slug: booking.building.slug,
          capacity: booking.building.capacity ?? null,
          location: booking.building.location ?? null
        }
      : undefined,
    usageHandover: booking.usageHandover
      ? {
          id: booking.usageHandover.id,
          keyGivenAt: booking.usageHandover.keyGivenAt,
          keyReturnedAt: booking.usageHandover.keyReturnedAt,
          conditionBefore: booking.usageHandover.conditionBefore,
          conditionAfter: booking.usageHandover.conditionAfter,
          notes: booking.usageHandover.notes,
          updatedAt: booking.usageHandover.updatedAt
        }
      : null,
    scheduleConflicts: booking.scheduleConflicts ?? undefined,
    statusHistory: (booking.statusHistory ?? []).map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      note: entry.note,
      actorName: entry.actor?.name ?? undefined,
      createdAt: entry.createdAt
    }))
  };
}

