import { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { MentorshipCycleBar } from '../../components/mentorship/MentorshipCycleBar';
import { PersonalInfoBanner } from '../../components/privacy/PersonalInfoBanner';
import {
  APPLICATION_STATUSES,
  MENTOR_TYPES,
  MENTORSHIP_ROLES,
  MentorType,
  MentorshipApplication,
  MentorshipApplicationStatus,
  MentorshipRole,
  MentorshipSettings,
} from '../../types/mentorship';
import { formatDateTimeDisplay } from '../../utils/mentorship';
import { maskEmail } from '../../utils/privacy';

interface MentorshipApplicationsPageProps {
  applications: MentorshipApplication[];
  settings: MentorshipSettings;
  canManageMentorship: boolean;
  canViewPersonalDetails: boolean;
  canMaskPersonalDetails?: boolean;
  revealedApplicationIds?: Set<string>;
  onRevealApplicationContact?: (application: MentorshipApplication) => void;
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycle: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
  onOpenApplicationDrawer: (application: MentorshipApplication) => void;
  onOpenCodeOfConduct: () => void;
  onExportCsv: () => void;
}

const APP_STATUS_STYLE: Record<MentorshipApplicationStatus, string> = {
  Applied: 'bg-[#FDF0F5] text-[#9E2556]',
  'Under review': 'bg-sky-50 text-sky-900',
  'Interview needed': 'bg-amber-50 text-amber-900',
  Approved: 'bg-[#EDF7F2] text-[#215E40]',
  Rejected: 'bg-rose-50 text-rose-800',
  Waitlisted: 'bg-[#F4EFF1] text-[#473E42]',
};

function getDaysSince(iso: string): number {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

export function MentorshipApplicationsPage({
  applications,
  settings,
  canManageMentorship,
  canViewPersonalDetails,
  canMaskPersonalDetails = false,
  revealedApplicationIds,
  onRevealApplicationContact,
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
  onOpenApplicationDrawer,
  onOpenCodeOfConduct,
  onExportCsv,
}: MentorshipApplicationsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<MentorshipRole | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<MentorshipApplicationStatus | 'All'>('All');
  const [mentorTypeFilter, setMentorTypeFilter] = useState<MentorType | 'All'>('All');

  const cycle = settings.activeCycle;
  const isCycleArchived = (settings.archivedCycles ?? []).includes(cycle);

  const cycleApps = useMemo(
    () => applications.filter((a) => a.cycle === cycle),
    [applications, cycle]
  );

  const summary = useMemo(() => {
    const waitingStatuses: MentorshipApplicationStatus[] = [
      'Applied',
      'Under review',
      'Interview needed',
    ];
    const waiting = cycleApps.filter((a) => waitingStatuses.includes(a.status));
    const staleWaiting = waiting.filter((a) => getDaysSince(a.submittedAt) > 7);
    const approved = cycleApps.filter((a) => a.status === 'Approved');
    return {
      total: cycleApps.length,
      waitingCount: waiting.length,
      staleCount: staleWaiting.length,
      approvedCount: approved.length,
    };
  }, [cycleApps]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...cycleApps]
      .filter((app) => {
        if (roleFilter !== 'All' && app.role !== roleFilter) return false;
        if (statusFilter !== 'All' && app.status !== statusFilter) return false;
        if (mentorTypeFilter !== 'All') {
          if (app.role !== 'mentor' || app.mentorType !== mentorTypeFilter) return false;
        }
        if (q) {
          const haystack = [
            app.fullName,
            app.fieldDiscipline,
            app.mentorType ?? '',
            canViewPersonalDetails ? app.email : '',
            canViewPersonalDetails ? app.studentNumber ?? '' : '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [
    cycleApps,
    roleFilter,
    statusFilter,
    mentorTypeFilter,
    searchQuery,
    canViewPersonalDetails,
  ]);

  return (
    <div className="space-y-6">
      <MentorshipCycleBar
        cycles={settings.cycles}
        activeCycle={cycle}
        archivedCycles={settings.archivedCycles}
        canManage={canManageMentorship}
        onSelectCycle={onSelectCycle}
        onAddCycle={onAddCycle}
        onOpenPublicFormPreview={onOpenPublicFormPreview}
      />

      <PersonalInfoBanner />

      {isCycleArchived && (
        <div className="rounded-2xl border border-[#E5D6DD] bg-[#FAF5F7] px-5 py-3 text-xs text-[#4F4248]">
          Cycle <strong className="text-[#171315]">{cycle}</strong> is archived. Applications and
          reviewer checklists are read-only.
        </div>
      )}

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 px-5 py-4">
          <p className="text-xs font-medium text-[#73666B]">Total applications</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#171315] tabular-nums">
            {summary.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 px-5 py-4">
          <p className="text-xs font-medium text-[#73666B]">Waiting for review</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#9E2556] tabular-nums">
            {summary.waitingCount}
          </p>
        </div>
        <div
          className={`rounded-2xl border px-5 py-4 ${
            summary.staleCount > 0
              ? 'border-amber-300 bg-amber-50/75'
              : 'border-[#EFE2E8] bg-white/88'
          }`}
        >
          <p className="text-xs font-medium text-[#73666B]">Waiting &gt; 7 days</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              summary.staleCount > 0 ? 'text-amber-900' : 'text-[#171315]'
            }`}
          >
            {summary.staleCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 px-5 py-4">
          <p className="text-xs font-medium text-[#73666B]">Approved for pairing</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#215E40] tabular-nums">
            {summary.approvedCount}
          </p>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EFE2E8] bg-white/88 p-4 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#968B90]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                canViewPersonalDetails
                  ? 'Search name, email, or student number...'
                  : 'Search applicant name or discipline...'
              }
              className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] pl-9 pr-3 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageMentorship && (
              <button
                type="button"
                onClick={onOpenCodeOfConduct}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                <span>Code of Conduct ({settings.codeOfConduct.version})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>Export CSV (with history)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as MentorshipRole | 'All')}
            className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315] capitalize focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All roles</option>
            {MENTORSHIP_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as MentorshipApplicationStatus | 'All')
            }
            className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All application statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by mentor type"
            value={mentorTypeFilter}
            onChange={(e) => setMentorTypeFilter(e.target.value as MentorType | 'All')}
            className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315] capitalize focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All mentor types</option>
            {MENTOR_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Applications Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Applications ({filteredApps.length})
            </h2>
            <p className="text-xs text-[#73666B]">
              Click any applicant to review their submission, checklist, status history, or invite.
            </p>
          </div>
        </div>

        {filteredApps.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#73666B]">
            No applications match the active filters in {cycle}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F3E6EC] text-[11px] font-medium text-[#73666B]">
                  <th className="py-3 pl-6 pr-3">Applicant</th>
                  <th className="py-3 px-3">Role / Type</th>
                  <th className="py-3 px-3">Discipline</th>
                  <th className="py-3 px-3">Checklist</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Submitted</th>
                  <th className="py-3 pl-3 pr-6">Last reviewed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EAF0] text-xs">
                {filteredApps.map((app) => {
                  const checklistVals = Object.values(app.checklist ?? {});
                  const doneCount = checklistVals.filter(Boolean).length;
                  const totalChecks = checklistVals.length || (app.role === 'mentee' ? 3 : 4);
                  const ageDays = getDaysSince(app.submittedAt);
                  const isWaiting =
                    app.status === 'Applied' ||
                    app.status === 'Under review' ||
                    app.status === 'Interview needed';
                  const isOver7Days = isWaiting && ageDays > 7;

                  return (
                    <tr
                      key={app.id}
                      onClick={() => onOpenApplicationDrawer(app)}
                      className="cursor-pointer hover:bg-[#FDF8FA] transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display text-xs sm:text-sm font-semibold text-[#171315]">
                            {app.fullName}
                          </p>
                          {app.anonymised && (
                            <span className="rounded-md bg-[#F4EFF1] px-1.5 py-0.5 text-[10px] font-medium text-[#665B60]">
                              Anonymised
                            </span>
                          )}
                        </div>
                        {app.anonymised ? (
                          <p className="text-[11px] text-[#85787E]">Redacted under POPIA</p>
                        ) : canViewPersonalDetails ? (
                          <p className="text-[11px] text-[#73666B]">
                            {app.email}
                            {app.studentNumber ? ` · #${app.studentNumber}` : ''}
                          </p>
                        ) : canMaskPersonalDetails ? (
                          revealedApplicationIds?.has(app.id) ? (
                            <p className="text-[11px] text-[#73666B]">{app.email}</p>
                          ) : (
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] text-[#85787E]">
                                {maskEmail(app.email)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRevealApplicationContact?.(app);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                              >
                                <Eye className="h-2.5 w-2.5" aria-hidden="true" />
                                Reveal
                              </button>
                            </div>
                          )
                        ) : null}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-medium capitalize text-[#171315]">{app.role}</span>
                        {app.role === 'mentor' && app.mentorType && (
                          <p className="text-[11px] capitalize text-[#73666B]">{app.mentorType}</p>
                        )}
                        {app.role === 'mentee' && app.yearOfStudy && (
                          <p className="text-[11px] text-[#73666B]">{app.yearOfStudy}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-[#473E42]">
                        {app.fieldDiscipline || '—'}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#473E42] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {doneCount === totalChecks && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-[#215E40]"
                              aria-hidden="true"
                            />
                          )}
                          {doneCount}/{totalChecks}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                            APP_STATUS_STYLE[app.status]
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="text-[#473E42]">
                          {formatDateTimeDisplay(app.submittedAt)}
                        </span>
                        {isOver7Days && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />
                            {ageDays}d waiting
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-[#665B60]">
                        {app.lastReviewedByName ? (
                          <div>
                            <p className="font-medium text-[#171315]">
                              {app.lastReviewedByName}
                            </p>
                            <p className="text-[11px]">
                              {app.lastReviewedAt
                                ? formatDateTimeDisplay(app.lastReviewedAt)
                                : ''}
                            </p>
                          </div>
                        ) : (
                          'Not reviewed'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
