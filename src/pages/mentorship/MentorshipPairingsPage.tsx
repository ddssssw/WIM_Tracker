import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { MentorshipCycleBar } from '../../components/mentorship/MentorshipCycleBar';
import { ReMatchQueuePanel } from '../../components/mentorship/ReMatchQueuePanel';
import {
  MentorshipApplication,
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPerson,
  MentorshipSettings,
  PAIRING_STATUSES,
  PairingOutcome,
  PairingStatus,
  ReMatchRequest,
} from '../../types/mentorship';
import { formatDisplayDate } from '../../utils/formatters';
import {
  computeSuggestedMatches,
  formatPairingLabel,
  getMentorActiveMenteeCounts,
  getPairingLastCheckIn,
} from '../../utils/mentorship';

interface MentorshipPairingsPageProps {
  people: MentorshipPerson[];
  applications: MentorshipApplication[];
  pairings: MentorshipPairing[];
  checkIns: MentorshipCheckIn[];
  reMatchRequests: ReMatchRequest[];
  canManageReMatchQueue: boolean;
  settings: MentorshipSettings;
  canManageMentorship: boolean;
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycle: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
  onCreatePairing: () => void;
  onCreateFromSuggestion: (mentorId: string, menteeId: string) => void;
  onEditPairing: (pairing: MentorshipPairing) => void;
  onEndPairing: (pairing: MentorshipPairing) => Promise<void>;
  onDeletePairing: (pairing: MentorshipPairing) => void;
  onOpenCheckInsForPairing: (pairingId: string) => void;
  onHandleReMatchAction: (
    requestId: string,
    action: {
      kind: 'pause' | 'end' | 'resolve_with_replacement';
      outcome?: PairingOutcome;
    }
  ) => Promise<void>;
  onRequestReMatch: (pairing: MentorshipPairing) => void;
  onOpenSuggestedMatchForPairing: (pairing: MentorshipPairing) => void;
  onOpenCsvImport: () => void;
  onExportCsv: () => void;
  onDownloadTemplate: () => void;
}

const PAIRING_STATUS_STYLE: Record<PairingStatus, string> = {
  active: 'bg-[#EDF7F2] text-[#215E40]',
  paused: 'bg-amber-50 text-amber-800 border border-amber-200',
  ended: 'bg-[#F4EFF1] text-[#665B60]',
};

export function MentorshipPairingsPage({
  people,
  applications,
  pairings,
  checkIns,
  reMatchRequests,
  canManageReMatchQueue,
  settings,
  canManageMentorship,
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
  onCreatePairing,
  onCreateFromSuggestion,
  onEditPairing,
  onEndPairing,
  onDeletePairing,
  onOpenCheckInsForPairing,
  onHandleReMatchAction,
  onRequestReMatch,
  onOpenSuggestedMatchForPairing,
  onOpenCsvImport,
  onExportCsv,
  onDownloadTemplate,
}: MentorshipPairingsPageProps) {
  const [statusFilter, setStatusFilter] = useState<PairingStatus | 'All'>('All');
  const cycle = settings.activeCycle;
  const isCycleArchived = (settings.archivedCycles ?? []).includes(cycle);
  const canEditCycle = canManageMentorship && !isCycleArchived;

  const peopleById = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people]
  );

  const cyclePairings = useMemo(
    () =>
      pairings
        .filter((p) => p.cycle === cycle)
        .filter((p) => statusFilter === 'All' || p.status === statusFilter)
        .sort((a, b) => {
          const order: Record<PairingStatus, number> = { active: 0, paused: 1, ended: 2 };
          if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
          return b.startDate.localeCompare(a.startDate);
        }),
    [pairings, cycle, statusFilter]
  );

  const mentorCounts = useMemo(
    () => getMentorActiveMenteeCounts(pairings, cycle),
    [pairings, cycle]
  );

  const suggestedMatches = useMemo(
    () =>
      computeSuggestedMatches(
        people,
        pairings,
        cycle,
        settings.maxMenteesPerMentor,
        applications
      ),
    [people, pairings, cycle, settings.maxMenteesPerMentor, applications]
  );

  const overCapacityMentors = useMemo(() => {
    const list: Array<{ mentorName: string; count: number }> = [];
    mentorCounts.forEach((count, mentorId) => {
      if (count > settings.maxMenteesPerMentor) {
        list.push({
          mentorName: peopleById.get(mentorId)?.fullName ?? 'Mentor',
          count,
        });
      }
    });
    return list;
  }, [mentorCounts, settings.maxMenteesPerMentor, peopleById]);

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

      {isCycleArchived && (
        <div className="rounded-2xl border border-[#E5D6DD] bg-[#FAF5F7] px-5 py-3 text-xs text-[#4F4248]">
          Cycle <strong className="text-[#171315]">{cycle}</strong> is archived. Pairings and
          suggested matches are read-only.
        </div>
      )}

      {/* Re-match requests queue (Strictly visible to Chairperson & Mentorship Lead only) */}
      {canManageReMatchQueue && (
        <ReMatchQueuePanel
          requests={reMatchRequests}
          pairings={pairings}
          peopleById={peopleById}
          cycle={cycle}
          isCycleArchived={isCycleArchived}
          onAction={onHandleReMatchAction}
          onOpenSuggestedMatchForPairing={onOpenSuggestedMatchForPairing}
        />
      )}

      {/* Action & CSV Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="pairing-status-filter" className="text-xs text-[#665B60]">
            Filter:
          </label>
          <select
            id="pairing-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PairingStatus | 'All')}
            className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs text-[#171315] capitalize focus:border-[#B83268] focus:outline-none"
          >
            <option value="All">All statuses</option>
            {PAIRING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="text-xs text-[#85787E]">
            Cap: <strong className="font-mono text-[#171315]">{settings.maxMenteesPerMentor}</strong>{' '}
            mentees / mentor
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
            <span>Template</span>
          </button>

          {canEditCycle && (
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>Import CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            <span>Export CSV (with check-ins)</span>
          </button>

          {canEditCycle && (
            <button
              type="button"
              onClick={onCreatePairing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New pairing</span>
            </button>
          )}
        </div>
      </div>

      {/* Over-capacity banner */}
      {overCapacityMentors.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Mentor capacity exceeded (max {settings.maxMenteesPerMentor} mentees per mentor)
            </p>
            <p className="mt-0.5 text-amber-900">
              {overCapacityMentors
                .map((m) => `${m.mentorName} currently has ${m.count} active mentees`)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Pairings Table / List */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Pairings ({cyclePairings.length})
            </h2>
            <p className="text-xs text-[#73666B]">
              Mentor-to-mentee relationships and latest check-in activity for {cycle}.
            </p>
          </div>
        </div>

        {cyclePairings.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#73666B]">
            No pairings found for {cycle}. Create a pairing or review suggested matches below.
          </div>
        ) : (
          <div className="divide-y divide-[#F5EAF0]">
            {cyclePairings.map((pairing) => {
              const label = formatPairingLabel(pairing, peopleById);
              const mentorCount = mentorCounts.get(pairing.mentorId) ?? 0;
              const isOverCap =
                pairing.status === 'active' && mentorCount > settings.maxMenteesPerMentor;
              const latestCheckIn = getPairingLastCheckIn(pairing.id, checkIns);
              const mentor = peopleById.get(pairing.mentorId);

              return (
                <div
                  key={pairing.id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 hover:bg-[#FDF8FA] transition-colors sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[#171315]">
                        {label.mentorName}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                          PAIRING_STATUS_STYLE[pairing.status]
                        }`}
                      >
                        {pairing.status}
                      </span>
                      {pairing.status === 'ended' && pairing.outcome && (
                        <span className="rounded-md bg-[#F4EFF1] px-2 py-0.5 text-[11px] capitalize text-[#473E42]">
                          Outcome: {pairing.outcome}
                        </span>
                      )}
                      {pairing.replacesPairingId && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-medium text-[#9E2556]">
                          <Link2 className="h-3 w-3" aria-hidden="true" />
                          Linked replacement
                        </span>
                      )}
                      {pairing.replacedByPairingId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] text-[#665B60]">
                          <Link2 className="h-3 w-3" aria-hidden="true" />
                          Re-matched to newer pairing
                        </span>
                      )}
                      {pairing.status === 'active' && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                            isOverCap
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-[#FAF6F8] text-[#665B60]'
                          }`}
                        >
                          {isOverCap && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                          {mentorCount}/{settings.maxMenteesPerMentor} cap
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#473E42]">
                      <span className="text-[#73666B]">Mentees:</span>
                      {label.menteeNames.map((name, idx) => (
                        <span
                          key={`${pairing.id}-${idx}`}
                          className="rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-xs font-medium text-[#171315]"
                        >
                          {name}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#73666B]">
                      {mentor?.fieldDiscipline && <span>{mentor.fieldDiscipline}</span>}
                      {mentor?.fieldDiscipline && <span aria-hidden="true">·</span>}
                      <span>Started {formatDisplayDate(pairing.startDate)}</span>
                      {pairing.endDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Ended {formatDisplayDate(pairing.endDate)}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        Last check-in:{' '}
                        {latestCheckIn ? formatDisplayDate(latestCheckIn.date) : 'None yet'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenCheckInsForPairing(pairing.id)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Check-ins</span>
                    </button>

                    {canEditCycle && (
                      <>
                        {pairing.status !== 'ended' && (
                          <button
                            type="button"
                            onClick={() => onRequestReMatch(pairing)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
                            title="Log a re-match request for this pairing"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Re-match</span>
                          </button>
                        )}
                        {pairing.status !== 'ended' && (
                          <button
                            type="button"
                            onClick={() => void onEndPairing(pairing)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] transition-colors cursor-pointer"
                            title="Mark pairing as ended"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>End</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditPairing(pairing)}
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
                          aria-label={`Edit pairing with ${label.mentorName}`}
                          title="Edit pairing"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePairing(pairing)}
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          aria-label={`Delete pairing with ${label.mentorName}`}
                          title="Delete pairing"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Suggested Matches Panel */}
      <section
        id="suggested-matches-panel"
        className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]"
      >
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Suggested matches ({cycle})
              </h2>
              <p className="text-xs text-[#73666B]">
                Ranks approved unmatched mentees against approved mentors by shared discipline,
                interests, and mentor capacity.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[#85787E] tabular-nums">
            {suggestedMatches.length} suggestions
          </span>
        </div>

        {suggestedMatches.length === 0 ? (
          <div className="px-6 py-8 text-xs text-[#73666B]">
            No unmatched mentees currently waiting for a mentor in {cycle}.
          </div>
        ) : (
          <div className="divide-y divide-[#F5EAF0]">
            {suggestedMatches.map((match) => (
              <div
                key={`${match.mentee.id}-${match.mentor.id}`}
                className="flex flex-col justify-between gap-3 px-6 py-4 hover:bg-[#FDF8FA] transition-colors sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#171315]">
                      {match.mentee.fullName}
                    </span>
                    <span className="text-xs text-[#85787E]">→</span>
                    <span className="font-display text-sm font-semibold text-[#9E2556]">
                      {match.mentor.fullName}
                    </span>
                    <span className="rounded-md bg-[#FAF6F8] border border-[#EFE2E8] px-2 py-0.5 font-mono text-[11px] font-medium text-[#473E42]">
                      Score {match.score}
                    </span>
                    {match.wouldExceedCapacity && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Mentor at capacity ({match.mentorCurrentCount}/{match.maxMenteesPerMentor})
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#665B60]">
                    {match.reasons.join(' · ')}
                  </p>
                </div>

                {canEditCycle && (
                  <button
                    type="button"
                    onClick={() => onCreateFromSuggestion(match.mentor.id, match.mentee.id)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                      match.wouldExceedCapacity
                        ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        : 'bg-[#B83268] text-white hover:bg-[#9E2556]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{match.wouldExceedCapacity ? 'Pair anyway' : 'Create pairing'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
