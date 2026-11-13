import { ForbiddenError } from '../errors/index.js';

export const pendingApprovalSelection = {
  where: { status: 'PENDING' }, orderBy: { stepNumber: 'asc' }, take: 1,
  select: { assigneeId: true, role: { select: { name: true } } }
};

export async function getOperatorAccessContext(db, actor) {
  if (!actor?.id || !Array.isArray(actor.roles)
    || !actor.roles.some((role) => ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(role))) {
    throw new ForbiddenError('An authorized operator account is required');
  }
  const isAdmin = actor.roles.includes('ADMIN');
  const assignmentRoles = actor.roles.filter((role) => ['APPROVER', 'BUILDING_OFFICER'].includes(role));
  const assignments = !assignmentRoles.length ? [] : await db.buildingAssignment.findMany({
    where: { userId: actor.id, role: { in: assignmentRoles } },
    select: { buildingId: true, role: true }
  });
  const approverBuildingIds = assignments.filter((row) => row.role === 'APPROVER').map((row) => row.buildingId);
  const officerBuildingIds = assignments.filter((row) => row.role === 'BUILDING_OFFICER').map((row) => row.buildingId);
  const branches = [];
  if (actor.roles.includes('PAYMENT_VERIFIER')) branches.push({ bookingType: 'RENTAL', status: { not: 'DRAFT' } });
  if (approverBuildingIds.length) branches.push({ buildingId: { in: approverBuildingIds }, status: { not: 'DRAFT' } });
  if (officerBuildingIds.length) branches.push({ buildingId: { in: officerBuildingIds }, status: { in: ['CONFIRMED', 'COMPLETED'] } });
  const buildingScope = isAdmin || actor.roles.includes('PAYMENT_VERIFIER') ? {}
    : { id: { in: [...new Set([...approverBuildingIds, ...officerBuildingIds])] } };
  return { actor, isAdmin, approverBuildingIds, officerBuildingIds, buildingScope,
    scope: isAdmin ? {} : branches.length ? { OR: branches } : { id: { in: [] } } };
}

export function getBookingCapabilities(context, booking, now = Date.now()) {
  const { actor, isAdmin, approverBuildingIds, officerBuildingIds } = context;
  const step = booking.approvalSteps?.[0];
  const assignedStep = step && (step.assigneeId ? step.assigneeId === actor.id : actor.roles.includes(step.role?.name));
  const ownsBooking = booking.requesterId === actor.id;
  const officer = actor.roles.includes('BUILDING_OFFICER') && officerBuildingIds.includes(booking.buildingId);
  const handover = booking.usageHandover;
  return {
    canReview: isAdmin && ['SUBMITTED', 'UNDER_REVIEW'].includes(booking.status),
    canApprove: booking.status === 'AWAITING_APPROVAL' && Boolean(step)
      && (isAdmin || (actor.roles.includes('APPROVER') && approverBuildingIds.includes(booking.buildingId) && Boolean(assignedStep))),
    canReadDocuments: isAdmin || ownsBooking || (actor.roles.includes('APPROVER') && approverBuildingIds.includes(booking.buildingId)),
    canReadPaymentProof: ownsBooking || actor.roles.includes('PAYMENT_VERIFIER'),
    canVerifyPayment: actor.roles.includes('PAYMENT_VERIFIER') && booking.bookingType === 'RENTAL' && booking.status === 'AWAITING_PAYMENT',
    canRecordHandover: officer && booking.status === 'CONFIRMED' && !handover,
    canRecordReturn: officer && booking.status === 'CONFIRMED' && Boolean(handover?.keyGivenAt) && !handover?.keyReturnedAt,
    canViewUsage: isAdmin || officer,
    canComplete: isAdmin && booking.status === 'CONFIRMED' && Boolean(handover?.keyGivenAt && handover?.keyReturnedAt)
      && new Date(booking.startsAt).getTime() <= now
  };
}
