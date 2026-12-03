import { SPONSOR_STATUSES, Sponsor, SponsorStatus } from '../types/sponsor';
import { formatZar } from '../utils/formatters';

interface SummaryCardsProps {
  sponsors: Sponsor[];
  activeStatusFilter: SponsorStatus | 'All';
  onSelectStatusFilter: (status: SponsorStatus | 'All') => void;
}

export function SummaryCards({
  sponsors,
  activeStatusFilter,
  onSelectStatusFilter,
}: SummaryCardsProps) {
  const totalSponsors = sponsors.length;
  const totalRequested = sponsors.reduce((sum, s) => sum + (s.amountRequested || 0), 0);
  const totalConfirmed = sponsors.reduce((sum, s) => sum + (s.amountConfirmed || 0), 0);
  const totalPaid = sponsors.reduce(
    (sum, s) =>
      s.paymentStage === 'Paid / Received' ? sum + (s.amountConfirmed || 0) : sum,
    0
  );

  const statusCounts = SPONSOR_STATUSES.reduce<Record<SponsorStatus, number>>((acc, status) => {
    acc[status] = 0;
    return acc;
  }, {} as Record<SponsorStatus, number>);

  for (const sponsor of sponsors) {
    if (statusCounts[sponsor.status] !== undefined) {
      statusCounts[sponsor.status] += 1;
    }
  }

  const confirmationRate =
    totalRequested > 0 ? Math.min(100, Math.round((totalConfirmed / totalRequested) * 100)) : 0;

  return (
    <section aria-label="Sponsorship summary" className="space-y-6">
      {/* Uniform Editorial Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <p className="text-xs font-medium text-[#73666B]">Total confirmed</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#B83268] tabular-nums">
            {formatZar(totalConfirmed)}
          </p>
          <p className="mt-2 text-xs text-[#85787E] tabular-nums">
            {totalConfirmed > 0
              ? `${formatZar(totalPaid)} paid · ${confirmationRate}% of ask`
              : totalRequested > 0
                ? `${confirmationRate}% of requested goal`
                : 'No active requests yet'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <p className="text-xs font-medium text-[#73666B]">Total requested</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#171315] tabular-nums">
            {formatZar(totalRequested)}
          </p>
          <p className="mt-2 text-xs text-[#85787E] tabular-nums">
            Across {sponsors.filter((s) => s.amountRequested > 0).length} proposals
          </p>
        </div>

        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <p className="text-xs font-medium text-[#73666B]">Total sponsors</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171315] tabular-nums">
            {totalSponsors}
          </p>
          <p className="mt-2 text-xs text-[#85787E] tabular-nums">
            {statusCounts['Confirmed']} confirmed · {statusCounts['In discussion']} in discussion
          </p>
        </div>
      </div>

      {/* Minimal Monotone Pipeline Breakdown */}
      <div className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex items-center justify-between gap-2 border-b border-[#F3E6EC] px-6 py-3.5">
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            Outreach pipeline
          </h2>
          {activeStatusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectStatusFilter('All')}
              className="text-xs font-medium text-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#F3E6EC]">
          {SPONSOR_STATUSES.map((status) => {
            const count = statusCounts[status];
            const isActive = activeStatusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onSelectStatusFilter(isActive ? 'All' : status)}
                className={`flex flex-col items-start justify-between px-5 py-4 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FDF0F5] text-[#9E2556]'
                    : 'hover:bg-[#FAF6F8] text-[#171315]'
                }`}
              >
                <span className="text-xs text-[#73666B] truncate w-full">{status}</span>
                <span
                  className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                    isActive ? 'text-[#B83268]' : 'text-[#171315]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
