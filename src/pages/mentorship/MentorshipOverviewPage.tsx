import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  FileText,
  Flag,
  HeartHandshake,
  RefreshCw,
  Star,
  Users,
} from 'lucide-react';
import { MentorshipCycleBar } from '../../components/mentorship/MentorshipCycleBar';
import {
  MentorshipApplication,
  MentorshipApplicationStatus,
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPerson,
  MentorshipSettings,
  MentorshipSurveySummary,
  ReMatchRequest,
} from '../../types/mentorship';
import { formatDisplayDate, getTodayIsoDate } from '../../utils/formatters';
import { formatPairingLabel, getPairingOverdueStatus } from '../../utils/mentorship';

interface MentorshipOverviewPageProps {
  people: MentorshipPerson[];
  applications: MentorshipApplication[];
  pairings: MentorshipPairing[];
  checkIns: MentorshipCheckIn[];
  reMatchRequests: ReMatchRequest[];
  canManageReMatchQueue: boolean;
  surveySummary: MentorshipSurveySummary;
  settings: MentorshipSettings;
  canManageMentorship: boolean;
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycle: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
  onOpenImpactReport: () => void;
  onNavigateApplications: () => void;
  onNavigatePeople: (role?: 'mentor' | 'mentee') => void;
  onNavigatePairings: () => void;
  onNavigateCheckIns: (pairingId?: string) => void;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function MentorshipOverviewPage({
  people,
  applications,
  pairings,
  checkIns,
  reMatchRequests,
  canManageReMatchQueue,
  surveySummary,
  settings,
  canManageMentorship,
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
  onOpenImpactReport,
  onNavigateApplications,
  onNavigatePeople,
  onNavigatePairings,
  onNavigateCheckIns,
}: MentorshipOverviewPageProps) {
  const today = getTodayIsoDate();
  const cycle = settings.activeCycle;

  const cyclePeople = useMemo(
    () => people.filter((p) => p.cycle === cycle),
    [people, cycle]
  );

  const cyclePairings = useMemo(
    () => pairings.filter((p) => p.cycle === cycle),
    [pairings, cycle]
  );

  const peopleById = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people]
  );

  const stats = useMemo(() => {
    const mentors = cyclePeople.filter((p) => p.role === 'mentor' && p.status !== 'withdrawn');
    const mentees = cyclePeople.filter((p) => p.role === 'mentee' && p.status !== 'withdrawn');
    const activePairings = cyclePairings.filter((p) => p.status === 'active');

    const activeMentorIds = new Set(activePairings.map((p) => p.mentorId));
    const activeMenteeIds = new Set(activePairings.flatMap((p) => p.menteeIds));

    const unmatchedMentors = mentors.filter((m) => !activeMentorIds.has(m.id)).length;
    const unmatchedMentees = mentees.filter((m) => !activeMenteeIds.has(m.id)).length;

    return {
      totalMentors: mentors.length,
      totalMentees: mentees.length,
      activePairings: activePairings.length,
      unmatchedMentees,
      unmatchedMentors,
    };
  }, [cyclePeople, cyclePairings]);

  const applicationQueue = useMemo(() => {
    const waitingStatuses: MentorshipApplicationStatus[] = [
      'Applied',
      'Under review',
      'Interview needed',
    ];
    const nowMs = Date.now();
    const cycleApps = applications.filter((a) => a.cycle === cycle);
    const waiting = cycleApps.filter((a) => waitingStatuses.includes(a.status));
    const staleOver7Days = waiting
      .map((app) => {
        const ageDays = Math.max(
          0,
          Math.floor((nowMs - new Date(app.submittedAt).getTime()) / (1000 * 60 * 60 * 24))
        );
        return { app, ageDays };
      })
      .filter((item) => item.ageDays > 7)
      .sort((a, b) => b.ageDays - a.ageDays);

    return { waiting, staleOver7Days };
  }, [applications, cycle]);

  const overduePairings = useMemo(() => {
    return cyclePairings
      .filter((p) => p.status === 'active')
      .map((pairing) => ({
        pairing,
        info: getPairingOverdueStatus(pairing, checkIns, settings.overdueDaysThreshold, today),
        label: formatPairingLabel(pairing, peopleById),
      }))
      .filter((item) => item.info.isOverdue)
      .sort((a, b) => b.info.daysSinceLast - a.info.daysSinceLast);
  }, [cyclePairings, checkIns, settings.overdueDaysThreshold, today, peopleById]);

  const flaggedPairings = useMemo(() => {
    const cyclePairingMap = new Map(cyclePairings.map((p) => [p.id, p]));
    const latestFlagByPairing = new Map<string, MentorshipCheckIn>();

    for (const checkIn of checkIns) {
      if (!checkIn.issueFlagged) continue;
      if (!cyclePairingMap.has(checkIn.pairingId)) continue;
      const existing = latestFlagByPairing.get(checkIn.pairingId);
      if (!existing || checkIn.date > existing.date) {
        latestFlagByPairing.set(checkIn.pairingId, checkIn);
      }
    }

    return Array.from(latestFlagByPairing.entries())
      .map(([pairingId, checkIn]) => {
        const pairing = cyclePairingMap.get(pairingId)!;
        return {
          pairing,
          checkIn,
          label: formatPairingLabel(pairing, peopleById),
        };
      })
      .sort((a, b) => b.checkIn.date.localeCompare(a.checkIn.date));
  }, [cyclePairings, checkIns, peopleById]);

  const activeReMatchRequests = useMemo(() => {
    if (!canManageReMatchQueue) return [];
    const cyclePairingMap = new Map(cyclePairings.map((p) => [p.id, p]));
    return reMatchRequests
      .filter((r) => r.cycle === cycle && r.status !== 'Resolved')
      .map((req) => {
        const pairing = cyclePairingMap.get(req.pairingId);
        return {
          req,
          pairing,
          label: pairing
            ? formatPairingLabel(pairing, peopleById).fullLabel
            : 'Pairing record',
        };
      });
  }, [canManageReMatchQueue, reMatchRequests, cycle, cyclePairings, peopleById]);

  const totalAttentionCount =
    activeReMatchRequests.length + flaggedPairings.length + overduePairings.length;

  const monthlyCheckInBars = useMemo(() => {
    const cyclePairingIds = new Set(cyclePairings.map((p) => p.id));
    const cycleCheckIns = checkIns.filter((c) => cyclePairingIds.has(c.pairingId));

    // Build last 6 calendar months relative to today
    const now = new Date();
    const months: Array<{ key: string; label: string; count: number }> = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = `${SHORT_MONTHS[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`;
      months.push({ key, label, count: 0 });
    }

    const byKey = new Map(months.map((m) => [m.key, m]));
    for (const entry of cycleCheckIns) {
      const monthKey = entry.date.slice(0, 7);
      const bucket = byKey.get(monthKey);
      if (bucket) {
        bucket.count += 1;
      }
    }

    const maxCount = Math.max(1, ...months.map((m) => m.count));
    return { months, maxCount, totalCycleCheckIns: cycleCheckIns.length };
  }, [cyclePairings, checkIns]);

  const kpiCards = [
    {
      label: 'Total mentors',
      value: stats.totalMentors,
      accent: 'text-[#171315]',
      onClick: () => onNavigatePeople('mentor'),
    },
    {
      label: 'Total mentees',
      value: stats.totalMentees,
      accent: 'text-[#171315]',
      onClick: () => onNavigatePeople('mentee'),
    },
    {
      label: 'Active pairings',
      value: stats.activePairings,
      accent: 'text-[#215E40]',
      onClick: onNavigatePairings,
    },
    {
      label: 'Unmatched mentees',
      value: stats.unmatchedMentees,
      accent: stats.unmatchedMentees > 0 ? 'text-[#B83268]' : 'text-[#171315]',
      onClick: onNavigatePairings,
    },
    {
      label: 'Unmatched mentors',
      value: stats.unmatchedMentors,
      accent: 'text-[#171315]',
      onClick: onNavigatePairings,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1">
          <MentorshipCycleBar
            cycles={settings.cycles}
            activeCycle={cycle}
            archivedCycles={settings.archivedCycles}
            canManage={canManageMentorship}
            onSelectCycle={onSelectCycle}
            onAddCycle={onAddCycle}
            onOpenPublicFormPreview={onOpenPublicFormPreview}
          />
        </div>
        <button
          type="button"
          onClick={onOpenImpactReport}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors shrink-0 cursor-pointer"
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Mentorship impact report</span>
        </button>
      </div>

      {/* Unified Pairings Needing Attention Card */}
      <section className="overflow-hidden rounded-2xl border border-[#E5B8CB] bg-white/92 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(184,50,104,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2DCE6] bg-[#FFF8FB] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Pairings needing attention ({cycle})
              </h2>
              <p className="text-xs text-[#73666B]">
                Combines {canManageReMatchQueue ? 'open re-match requests, ' : ''}flagged &ldquo;I need help&rdquo; check-ins, and long-overdue pairs.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {canManageReMatchQueue && (
              <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#9E2556]">
                {activeReMatchRequests.length} re-match
              </span>
            )}
            <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
              {flaggedPairings.length} flagged
            </span>
            <span className="rounded-md bg-[#FAF6F8] border border-[#EAD9E0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#473E42]">
              {overduePairings.length} overdue
            </span>
          </div>
        </div>

        {totalAttentionCount === 0 ? (
          <div className="px-6 py-5 text-xs text-[#665B60]">
            All {cycle} pairings are healthy — no open re-match requests, flagged issues, or overdue check-ins.
          </div>
        ) : (
          <div className="divide-y divide-[#F5EAF0]">
            {activeReMatchRequests.map(({ req, label }) => (
              <div
                key={`attn-rm-${req.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#FDF8FA]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556]">
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Re-match request ({req.status})
                    </span>
                    <span className="font-display text-xs sm:text-sm font-semibold text-[#171315]">
                      {label}
                    </span>
                  </div>
                  <p className="text-xs text-[#665B60]">
                    Requested by {req.requesterName} ({req.requesterRole}) · Reason:{' '}
                    <span className="capitalize font-medium text-[#171315]">{req.reason}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigatePairings}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer shrink-0"
                >
                  <span>Review queue</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}

            {flaggedPairings.map(({ pairing, checkIn, label }) => (
              <div
                key={`attn-flag-${pairing.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#FDF8FA]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      <Flag className="h-3 w-3" aria-hidden="true" />
                      I need help
                    </span>
                    <span className="font-display text-xs sm:text-sm font-semibold text-[#171315]">
                      {label.fullLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#665B60] line-clamp-1">
                    {formatDisplayDate(checkIn.date)} — {checkIn.note}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateCheckIns(pairing.id)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50 cursor-pointer shrink-0"
                >
                  <span>Review</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}

            {overduePairings.slice(0, 4).map(({ pairing, info, label }) => (
              <div
                key={`attn-over-${pairing.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#FDF8FA]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF6F8] border border-[#EAD9E0] px-2 py-0.5 text-[11px] font-semibold text-[#473E42]">
                      <CalendarClock className="h-3 w-3 text-[#B83268]" aria-hidden="true" />
                      {info.daysSinceLast}d overdue
                    </span>
                    <span className="font-display text-xs sm:text-sm font-semibold text-[#171315]">
                      {label.fullLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#665B60]">
                    {info.hasNeverCheckedIn
                      ? `No check-in logged since start (${formatDisplayDate(pairing.startDate)})`
                      : `Last check-in on ${formatDisplayDate(info.lastCheckInDate ?? '')}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateCheckIns(pairing.id)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer shrink-0"
                >
                  <span>Follow up</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Flagged "I need help" Check-ins — Detailed List */}
      <section className="overflow-hidden rounded-2xl border border-amber-300 bg-amber-50/55 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex items-center justify-between gap-3 border-b border-amber-200/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Flag className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Flagged &ldquo;I need help&rdquo; check-ins
              </h2>
              <p className="text-xs text-[#73666B]">
                Mentor, mentee, or committee check-ins marked for immediate support.
              </p>
            </div>
          </div>
          <span className="rounded-md bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-900 tabular-nums">
            {flaggedPairings.length}
          </span>
        </div>

        {flaggedPairings.length === 0 ? (
          <div className="px-6 py-5 text-xs text-[#665B60]">
            No &ldquo;I need help&rdquo; requests flagged in {cycle} check-ins.
          </div>
        ) : (
          <div className="divide-y divide-amber-200/60">
            {flaggedPairings.map(({ pairing, checkIn, label }) => (
              <div
                key={pairing.id}
                className="flex flex-wrap items-start justify-between gap-3 bg-white/85 px-6 py-3.5 hover:bg-white transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xs sm:text-sm font-semibold text-[#171315]">
                      {label.fullLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Flagged {formatDisplayDate(checkIn.date)}
                    </span>
                    {checkIn.loggedBy && (
                      <span className="text-[11px] text-[#73666B]">
                        by {checkIn.loggedBy}
                        {checkIn.loggedByRole ? ` (${checkIn.loggedByRole})` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#473E42] line-clamp-2">{checkIn.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateCheckIns(pairing.id)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50 transition-colors shrink-0 cursor-pointer"
                >
                  <span>Review</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5 Overview KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left rounded-2xl border border-[#EFE2E8] bg-white/88 p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] hover:border-[#D9B8C6] transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#73666B]">{card.label}</p>
            <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${card.accent}`}>
              {card.value}
            </p>
          </button>
        ))}
      </section>

      {/* Applications Review Queue Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={onNavigateApplications}
          className="flex items-center justify-between gap-4 rounded-2xl border border-[#EFE2E8] bg-white/88 p-5 text-left backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] hover:border-[#D9B8C6] transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
              <FileText className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
              <span>Applications waiting for review</span>
            </div>
            <p className="text-xs text-[#73666B]">
              Applied, under review, or needing an intro call in {cycle}.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-2xl font-semibold text-[#9E2556] tabular-nums">
              {applicationQueue.waiting.length}
            </span>
            <ArrowRight className="h-4 w-4 text-[#968B90]" aria-hidden="true" />
          </div>
        </button>

        <button
          type="button"
          onClick={onNavigateApplications}
          className={`flex items-center justify-between gap-4 rounded-2xl border p-5 text-left transition-colors cursor-pointer ${
            applicationQueue.staleOver7Days.length > 0
              ? 'border-amber-300 bg-amber-50/75 hover:bg-amber-50'
              : 'border-[#EFE2E8] bg-white/88 hover:border-[#D9B8C6]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
              <CalendarClock
                className={`h-4 w-4 ${
                  applicationQueue.staleOver7Days.length > 0
                    ? 'text-amber-700'
                    : 'text-[#85787E]'
                }`}
                aria-hidden="true"
              />
              <span>Applications &gt; 7 days without decision</span>
            </div>
            <p className="text-xs text-[#665B60]">
              {applicationQueue.staleOver7Days.length > 0
                ? `${applicationQueue.staleOver7Days
                    .slice(0, 2)
                    .map((item) => `${item.app.fullName} (${item.ageDays}d)`)
                    .join(', ')}${
                    applicationQueue.staleOver7Days.length > 2
                      ? ` +${applicationQueue.staleOver7Days.length - 2} more`
                      : ''
                  }`
                : `No applications waiting over 7 days in ${cycle}.`}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${
                applicationQueue.staleOver7Days.length > 0
                  ? 'text-amber-900'
                  : 'text-[#171315]'
              }`}
            >
              {applicationQueue.staleOver7Days.length}
            </span>
            <ArrowRight className="h-4 w-4 text-[#968B90]" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Highlighted: No check-in in last N days */}
      <section className="overflow-hidden rounded-2xl border border-[#E5B8CB] bg-[#FFF8FB] shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(184,50,104,0.12)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#F2DCE6] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                No check-in in {settings.overdueDaysThreshold}+ days
              </h2>
              <p className="text-xs text-[#73666B]">
                Active {cycle} pairings overdue for a mentor/mentee catch-up.
              </p>
            </div>
          </div>
          <span className="rounded-md bg-[#FDF0F5] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#B83268] tabular-nums">
            {overduePairings.length}
          </span>
        </div>

        {overduePairings.length === 0 ? (
          <div className="px-6 py-7 text-xs text-[#665B60]">
            All active pairings have had a check-in within the last {settings.overdueDaysThreshold}{' '}
            days.
          </div>
        ) : (
          <div className="divide-y divide-[#F2DCE6]">
            {overduePairings.map(({ pairing, info, label }) => (
              <div
                key={pairing.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-white/75 px-6 py-3.5 hover:bg-white transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-display text-xs sm:text-sm font-semibold text-[#171315] truncate">
                    {label.fullLabel}
                  </p>
                  <p className="text-xs text-[#9E2556] font-medium">
                    {info.daysSinceLast} days since{' '}
                    {info.hasNeverCheckedIn
                      ? `pairing started (${formatDisplayDate(pairing.startDate)})`
                      : `last check-in (${formatDisplayDate(info.lastCheckInDate ?? '')})`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateCheckIns(pairing.id)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors shrink-0 cursor-pointer"
                >
                  <span>{canManageMentorship ? 'Log check-in' : 'View check-ins'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Check-ins Per Month Chart */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Check-ins per month ({cycle})
              </h2>
              <p className="text-xs text-[#73666B]">
                Monthly mentorship touchpoints logged across the last 6 months.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[#665B60] tabular-nums">
            {monthlyCheckInBars.totalCycleCheckIns} total check-ins
          </span>
        </div>

        <div className="grid grid-cols-6 gap-3 pt-2">
          {monthlyCheckInBars.months.map((bar) => {
            const heightPct =
              bar.count === 0
                ? 4
                : Math.max(14, Math.round((bar.count / monthlyCheckInBars.maxCount) * 100));
            return (
              <div key={bar.key} className="flex flex-col items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#171315] tabular-nums">
                  {bar.count}
                </span>
                <div className="flex h-36 w-full max-w-[54px] items-end rounded-xl bg-[#FAF6F8] p-1.5 border border-[#F3E6EC]">
                  <div
                    className={`w-full rounded-lg transition-all ${
                      bar.count > 0 ? 'bg-[#B83268]' : 'bg-[#EAD9E0]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${bar.label}: ${bar.count} check-in${bar.count === 1 ? '' : 's'}`}
                  />
                </div>
                <span className="font-mono text-[11px] text-[#73666B]">{bar.label}</span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] pt-3 text-xs text-[#73666B]">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            Mentor capacity rule: max {settings.maxMenteesPerMentor} mentees per mentor
          </span>
          <button
            type="button"
            onClick={() => onNavigatePairings()}
            className="font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
          >
            View suggested matches →
          </button>
        </div>
      </section>

      {/* Cycle Survey Summary (Ratings Only) */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Star className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Cycle {cycle} pulse survey summary (ratings only)
              </h2>
              <p className="text-xs text-[#73666B]">
                Aggregate participant ratings across {surveySummary.responseCount} submitted response
                {surveySummary.responseCount === 1 ? '' : 's'}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenImpactReport}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Impact Report</span>
          </button>
        </div>

        {surveySummary.responseCount === 0 ? (
          <p className="text-xs text-[#73666B]">
            No pulse survey ratings recorded yet for {cycle}.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Overall avg', val: surveySummary.overallAverage, highlight: true },
              { label: 'Overall experience', val: surveySummary.averageOverall, highlight: false },
              { label: 'Pairing support', val: surveySummary.averageSupport, highlight: false },
              { label: 'Communication', val: surveySummary.averageCommunication, highlight: false },
              { label: 'Goals progress', val: surveySummary.averageGoalsProgress, highlight: false },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border p-3 text-center ${
                  item.highlight
                    ? 'border-[#E5B8CB] bg-[#FDF0F5]'
                    : 'border-[#EFE2E8] bg-[#FAF6F8]'
                }`}
              >
                <p
                  className={`font-mono text-lg font-semibold tabular-nums ${
                    item.highlight ? 'text-[#9E2556]' : 'text-[#171315]'
                  }`}
                >
                  {item.val} / 5
                </p>
                <p className="text-[11px] text-[#665B60]">{item.label}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
