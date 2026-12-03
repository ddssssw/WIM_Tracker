import { SponsorStatus } from '../types/sponsor';

interface StatusBadgeProps {
  status: SponsorStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<SponsorStatus, string> = {
  'Not contacted': 'bg-[#F4F1F2] text-[#5C5357]',
  Contacted: 'bg-[#EEF4FA] text-[#315273]',
  'Awaiting reply': 'bg-[#FAF3E8] text-[#7A5826]',
  'In discussion': 'bg-[#FDF0F5] text-[#9E2556]',
  Confirmed: 'bg-[#ECF6F0] text-[#215E40]',
  Declined: 'bg-[#FAF0F1] text-[#8C3442]',
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES['Not contacted'];

  return (
    <span
      className={`inline-flex items-center rounded-md font-medium whitespace-nowrap shrink-0 ${style} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      {status}
    </span>
  );
}
