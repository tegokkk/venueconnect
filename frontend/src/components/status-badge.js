import { Clock, Eye, FilePenLine, ListChecks, CreditCard, CircleCheck, CircleX, Ban, CalendarX, BadgeCheck, CircleHelp, FileText } from 'lucide-react';
import { getBookingStatusClass, getBookingStatusLabel } from '@/lib/booking-display';

const icons = {
  DRAFT: FileText,
  SUBMITTED: Clock,
  UNDER_REVIEW: Eye,
  REVISION_REQUESTED: FilePenLine,
  AWAITING_APPROVAL: ListChecks,
  AWAITING_PAYMENT: CreditCard,
  CONFIRMED: CircleCheck,
  REJECTED: CircleX,
  CANCELLED: Ban,
  EXPIRED: CalendarX,
  COMPLETED: BadgeCheck
};

export default function StatusBadge({ status, className = '' }) {
  const Icon = icons[status] ?? CircleHelp;
  return (
    <span className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold leading-none ${getBookingStatusClass(status)} ${className}`}>
      <Icon size={14} aria-hidden="true" className="shrink-0" />
      <span>{getBookingStatusLabel(status)}</span>
    </span>
  );
}
