import { ArrowRight, BookOpen, FileBarChart2, RefreshCw } from 'lucide-react';
import { NeedsFollowUpSection } from '../components/NeedsFollowUpSection';
import { SummaryCards } from '../components/SummaryCards';
import { EventTargetsMap } from '../services/eventTargetRepository';
import { DiaryEntry } from '../types/diary';
import { Sponsor, SponsorStatus } from '../types/sponsor';
import { formatDisplayDate, formatZar } from '../utils/formatters';
import { RolePermissions } from '../utils/permissions';

interface DashboardOverviewPageProps {
  sponsors: Sponsor[];
  diaryEntries: DiaryEntry[];
  eventTargets: EventTargetsMap;
  permissions: RolePermissions;
  reportsOutstandingCount?: number;
  renewalsDueCount?: number;
  onOpenContactLog: (sponsor: Sponsor) => void;
  onEditSponsor: (sponsor: Sponsor) => void;
  onClearFollowUp: (sponsor: Sponsor) => void;
  onNavigateToSponsors: (statusFilter?: SponsorStatus | 'All', eventFilter?: string) => void;
  onNavigateToEvents: () => void;
  onNavigateToDiary: () => void;
  onNavigateToRenewals?: () => void;
  onOpenBulkReports?: () => void;
}

export function DashboardOverviewPage({
  sponsors,
  diaryEntries,
  eventTargets,
  permissions,
  reportsOutstandingCount = 0,
  renewalsDueCount = 0,
  onOpenContactLog,
  onEditSponsor,
  onClearFollowUp,
  onNavigateToSponsors,
  onNavigateToEvents,
  onNavigateToDiary,
  onNavigateToRenewals,
  onOpenBulkReports,
}: DashboardOverviewPageProps) {
  const recentActivity = sponsors
    .flatMap((sponsor) =>
      sponsor.contactLogs.map((log) => ({
        sponsor,
        log,
      }))
    )
    .sort((a, b) => b.log.date.localeCompare(a.log.date))
    .slice(0, 5);

  const visibleDiary = (
    permissions.canManageDiary
      ? diaryEntries
      : diaryEntries.filter((d) => d.sharedWithTeam)
  ).slice(0, 3);

  const eventSummaryMap = new Map<
    string,
    { name: string; count: number; requested: number; confirmed: number }
  >();

  for (const s of sponsors) {
    const key = s.eventPurpose.trim() || 'General Society Support';
    const current = eventSummaryMap.get(key) ?? {
      name: key,
      count: 0,
      requested: 0,
      confirmed: 0,
    };
    current.count += 1;
    current.requested += s.amountRequested || 0;
    current.confirmed += s.amountConfirmed || 0;
    eventSummaryMap.set(key, current);
  }

  Object.keys(eventTargets).forEach((eventName) => {
    if (!eventSummaryMap.has(eventName)) {
      eventSummaryMap.set(eventName, {
        name: eventName,
        count: 0,
        requested: 0,
        confirmed: 0,
      });
    }
  });

  const eventSummaries = Array.from(eventSummaryMap.values())
    .sort((a, b) => (eventTargets[b.name] || b.requested) - (eventTargets[a.name] || a.requested))
    .slice(0, 4);

  const todayFormatted = new Date().toLocaleDateString('en-ZA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Quiet Office Desk Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#73666B]">
          {todayFormatted} ·{' '}
          {permissions.isAdmin
            ? 'Chairperson office desk (Admin)'
            : 'Committee view-only board'}
        </p>
        <button
          type="button"
          onClick={onNavigateToDiary}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{permissions.canManageDiary ? 'Open office diary' : 'View updates'}</span>
        </button>
      </div>

      {permissions.canViewFollowUps && (
        <NeedsFollowUpSection
          sponsors={sponsors}
          canEdit={permissions.isAdmin}
          onOpenContactLog={onOpenContactLog}
          onEditSponsor={onEditSponsor}
          onClearFollowUp={onClearFollowUp}
        />
      )}

      <SummaryCards
        sponsors={sponsors}
        activeStatusFilter="All"
        onSelectStatusFilter={(status) => onNavigateToSponsors(status, 'All')}
      />

      {/* Reports Outstanding & Renewals Due Cards */}
      {permissions.canAccessSponsorshipPages && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              if (permissions.canManageSponsorReports && onOpenBulkReports) {
                onOpenBulkReports();
              } else {
                onNavigateToSponsors('Confirmed', 'All');
              }
            }}
            className="flex items-center justify-between gap-4 rounded-2xl border border-[#EFE2E8] bg-white/88 px-6 py-4 text-left backdrop-blur-xl transition-all hover:border-[#D9B8C6] shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] cursor-pointer"
          >
            <div>
              <p className="text-xs font-medium text-[#73666B]">Reports outstanding</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#171315] tabular-nums">
                {reportsOutstandingCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#85787E]">
                Confirmed sponsors with Not started or Draft impact reports
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF0F5] text-[#B83268]">
              <FileBarChart2 className="h-5 w-5" aria-hidden="true" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToRenewals?.()}
            className="flex items-center justify-between gap-4 rounded-2xl border border-[#EFE2E8] bg-white/88 px-6 py-4 text-left backdrop-blur-xl transition-all hover:border-[#D9B8C6] shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] cursor-pointer"
          >
            <div>
              <p className="text-xs font-medium text-[#73666B]">Renewals due</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#B83268] tabular-nums">
                {renewalsDueCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#85787E]">
                Overdue or renewing within the next 90 days
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF0F5] text-[#B83268]">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </div>
          </button>
        </div>
      )}

      {/* Office Diary Highlights (Pinned / Latest) */}
      {visibleDiary.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#F3E6EC] px-6 py-3.5">
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              {permissions.canManageDiary ? 'Office diary' : 'Chairperson updates'}
            </h2>
            <button
              type="button"
              onClick={onNavigateToDiary}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              <span>{permissions.canManageDiary ? 'Write note' : 'View all'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 divide-y md:divide-y-0 md:divide-x divide-[#F5EAF0] md:grid-cols-3">
            {visibleDiary.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={onNavigateToDiary}
                className="p-5 text-left hover:bg-[#FAF6F8] transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-medium text-[#B83268]">
                    {formatDisplayDate(entry.date)}
                  </span>
                  <span className="text-[#85787E]">{entry.category}</span>
                </div>
                <p
                  className={`font-display text-sm font-semibold truncate ${
                    entry.completed ? 'line-through text-[#968B90]' : 'text-[#171315]'
                  }`}
                >
                  {entry.title}
                </p>
                {entry.content && (
                  <p className="text-xs text-[#665B60] line-clamp-2">{entry.content}</p>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Activity */}
        <section className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#F3E6EC] px-6 py-4">
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Recent outreach
            </h2>
            <button
              type="button"
              onClick={() => onNavigateToSponsors('All', 'All')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B83268] hover:text-[#9E2556] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All sponsors</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#73666B]">
              No outreach activity logged yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#F5EAF0] px-6">
              {recentActivity.map(({ sponsor, log }) => (
                <li key={log.id} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenContactLog(sponsor)}
                      className="font-display text-sm font-medium text-[#171315] hover:text-[#B83268] transition-colors text-left cursor-pointer truncate"
                    >
                      {sponsor.companyName}
                    </button>
                    <span className="font-mono text-xs text-[#85787E] tabular-nums shrink-0">
                      {formatDisplayDate(log.date)}
                      {log.channel ? ` · ${log.channel}` : ''}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#665B60]">
                    {log.note}
                    {log.loggedByName ? (
                      <span className="text-[#968B90]"> — {log.loggedByName}</span>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Funding by Event */}
        <section className="lg:col-span-5 overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#F3E6EC] px-6 py-4">
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Funding by event
            </h2>
            <button
              type="button"
              onClick={onNavigateToEvents}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B83268] hover:text-[#9E2556] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {eventSummaries.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#73666B]">
              Add events or sponsors to compare campaign progress.
            </div>
          ) : (
            <div className="divide-y divide-[#F5EAF0]">
              {eventSummaries.map((ev) => {
                const target = eventTargets[ev.name] ?? 0;
                const denominator = target > 0 ? target : ev.requested;
                const pct =
                  denominator > 0
                    ? Math.min(100, Math.round((ev.confirmed / denominator) * 100))
                    : 0;
                return (
                  <button
                    key={ev.name}
                    type="button"
                    onClick={() => onNavigateToSponsors('All', ev.name)}
                    className="block w-full px-6 py-3.5 text-left hover:bg-[#FAF6F8] transition-colors cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-[#171315] truncate">
                        {ev.name}
                      </span>
                      <span className="font-mono text-xs text-[#85787E] shrink-0">
                        {ev.count}
                      </span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#F3E6EC]">
                      <div
                        className="h-full rounded-full bg-[#B83268]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="font-medium text-[#B83268]">
                        {formatZar(ev.confirmed)}
                      </span>
                      <span className="text-[#85787E]">
                        {target > 0 ? `${formatZar(target)} goal` : formatZar(ev.requested)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
