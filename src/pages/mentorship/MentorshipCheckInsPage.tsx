import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  Mail,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { MentorshipCycleBar } from '../../components/mentorship/MentorshipCycleBar';
import {
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPerson,
  MentorshipSettings,
} from '../../types/mentorship';
import { formatDisplayDate, getTodayIsoDate, shiftIsoDate } from '../../utils/formatters';
import {
  buildOverdueReminderMailtoUrl,
  downloadCheckInIcs,
  formatPairingLabel,
  getPairingOverdueStatus,
} from '../../utils/mentorship';

interface MentorshipCheckInsPageProps {
  people: MentorshipPerson[];
  pairings: MentorshipPairing[];
  checkIns: MentorshipCheckIn[];
  settings: MentorshipSettings;
  canManageMentorship: boolean;
  senderName?: string;
  initialPairingFilterId?: string;
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycle: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
  onLogCheckIn: (pairingId?: string) => void;
  onEditCheckIn: (checkIn: MentorshipCheckIn) => void;
  onDeleteCheckIn: (checkIn: MentorshipCheckIn) => void;
  onSendReminder?: (params: {
    pairing: MentorshipPairing;
    mentor?: MentorshipPerson;
    mentees: MentorshipPerson[];
    daysSinceLast: number;
    overdueDaysThreshold: number;
  }) => Promise<void>;
}

export function MentorshipCheckInsPage({
  people,
  pairings,
  checkIns,
  settings,
  canManageMentorship,
  senderName = 'WIM Mentorship Committee',
  initialPairingFilterId = 'All',
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
  onLogCheckIn,
  onEditCheckIn,
  onDeleteCheckIn,
  onSendReminder,
}: MentorshipCheckInsPageProps) {
  const [pairingFilter, setPairingFilter] = useState<string>(initialPairingFilterId);
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const today = getTodayIsoDate();
  const cycle = settings.activeCycle;
  const isCycleArchived = (settings.archivedCycles ?? []).includes(cycle);
  const canEditCycle = canManageMentorship && !isCycleArchived;

  const peopleById = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people]
  );

  const cyclePairings = useMemo(
    () => pairings.filter((p) => p.cycle === cycle),
    [pairings, cycle]
  );

  const pairingMap = useMemo(
    () => new Map(cyclePairings.map((p) => [p.id, p])),
    [cyclePairings]
  );

  const overdueQueue = useMemo(() => {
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

  const allPairingMap = useMemo(
    () => new Map(pairings.map((p) => [p.id, p])),
    [pairings]
  );

  const selectedPairingIds = useMemo(() => {
    if (pairingFilter === 'All') return null;
    const ids = new Set<string>([pairingFilter]);
    let cursor = allPairingMap.get(pairingFilter);
    while (cursor?.replacesPairingId && !ids.has(cursor.replacesPairingId)) {
      ids.add(cursor.replacesPairingId);
      cursor = allPairingMap.get(cursor.replacesPairingId);
    }
    return ids;
  }, [pairingFilter, allPairingMap]);

  const sortedCheckIns = useMemo(() => {
    return checkIns
      .filter((c) => {
        if (selectedPairingIds) {
          return selectedPairingIds.has(c.pairingId);
        }
        return pairingMap.has(c.pairingId);
      })
      .filter((c) => !flaggedOnly || c.issueFlagged)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [checkIns, pairingMap, selectedPairingIds, flaggedOnly]);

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
          Cycle <strong className="text-[#171315]">{cycle}</strong> is archived. Check-ins are
          read-only.
        </div>
      )}

      {/* Overdue Queue (styled like the existing Follow-ups queue) */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex items-baseline justify-between gap-2 border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Overdue queue
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Active {cycle} pairings with no check-in in the last {settings.overdueDaysThreshold}{' '}
              days.
            </p>
          </div>
          <span className="font-mono text-xs text-[#85787E] tabular-nums">
            {overdueQueue.length}
          </span>
        </div>

        {overdueQueue.length === 0 ? (
          <p className="px-6 py-6 text-xs text-[#85787E]">
            No overdue pairings in this queue.
          </p>
        ) : (
          <div className="divide-y divide-[#F5EAF0]">
            {overdueQueue.map(({ pairing, info, label }) => {
              const mentor = peopleById.get(pairing.mentorId);
              const mentees = pairing.menteeIds
                .map((id) => peopleById.get(id))
                .filter((p): p is MentorshipPerson => Boolean(p));
              const suggestedReminderDate = shiftIsoDate(today, 3);
              const remindHref = buildOverdueReminderMailtoUrl({
                mentor,
                mentees,
                cycle,
                daysSinceLast: info.daysSinceLast,
                overdueDaysThreshold: settings.overdueDaysThreshold,
                senderName,
              });

              return (
                <div
                  key={pairing.id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 transition-colors hover:bg-[#FDF8FA] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-sm font-semibold text-[#171315]">
                        {label.fullLabel}
                      </span>
                      {mentor?.fieldDiscipline && (
                        <span className="rounded-md bg-[#FAF6F8] border border-[#EFE2E8] px-2 py-0.5 text-[11px] text-[#665B60]">
                          {mentor.fieldDiscipline}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-[#B83268]">
                      Overdue · {info.daysSinceLast} days since{' '}
                      {info.hasNeverCheckedIn
                        ? `start (${formatDisplayDate(pairing.startDate)})`
                        : `last check-in (${formatDisplayDate(info.lastCheckInDate ?? '')})`}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEditCycle && (
                      <>
                        {onSendReminder && (
                          <button
                            type="button"
                            onClick={() =>
                              void onSendReminder({
                                pairing,
                                mentor,
                                mentees,
                                daysSinceLast: info.daysSinceLast,
                                overdueDaysThreshold: settings.overdueDaysThreshold,
                              })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#B83268] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            title="Send in-app notification & check POPIA consent for email reminder"
                          >
                            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Send reminder</span>
                          </button>
                        )}
                        <a
                          href={remindHref}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#171315] hover:border-[#B83268] hover:text-[#B83268] transition-colors whitespace-nowrap shrink-0"
                          title={`Open mail app reminder for ${label.mentorName}`}
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Email app</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => onLogCheckIn(pairing.id)}
                          className="inline-flex min-h-[36px] items-center rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Log check-in
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        downloadCheckInIcs({
                          id: pairing.id,
                          nextCheckInDate: suggestedReminderDate,
                          mentorName: label.mentorName,
                          menteeNames: label.menteeNames,
                          cycle,
                          note: 'Overdue mentorship check-in follow-up reminder.',
                        })
                      }
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Download calendar reminder for ${label.mentorName}`}
                      title="Download check-in reminder (.ics)"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Check-ins History List (Sorted by Date) */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Check-in log ({sortedCheckIns.length})
            </h2>
            <p className="text-xs text-[#73666B]">
              Sorted newest first with channel, participant/committee logger attribution, and .ics
              reminders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter check-ins by pairing"
              value={pairingFilter}
              onChange={(e) => setPairingFilter(e.target.value)}
              className="min-h-[36px] max-w-[240px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
            >
              <option value="All">All pairings ({cycle})</option>
              {cyclePairings.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPairingLabel(p, peopleById).fullLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setFlaggedOnly((prev) => !prev)}
              className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                flaggedOnly
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-[#EAD9E0] bg-white text-[#665B60] hover:border-[#D9B8C6]'
              }`}
            >
              Flagged only
            </button>

            {canEditCycle && (
              <button
                type="button"
                onClick={() =>
                  onLogCheckIn(pairingFilter !== 'All' ? pairingFilter : undefined)
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log check-in</span>
              </button>
            )}
          </div>
        </div>

        {sortedCheckIns.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#73666B]">
            No check-ins recorded for this filter.
          </div>
        ) : (
          <div className="divide-y divide-[#F5EAF0]">
            {sortedCheckIns.map((entry) => {
              const pairing = allPairingMap.get(entry.pairingId) ?? pairingMap.get(entry.pairingId);
              const label = pairing
                ? formatPairingLabel(pairing, peopleById)
                : { mentorName: 'Pairing', menteeNames: [], fullLabel: 'Pairing' };
              const isParticipantLog =
                entry.loggedByRole === 'Mentor' || entry.loggedByRole === 'Mentee';
              const isLinkedPrevious =
                pairingFilter !== 'All' && entry.pairingId !== pairingFilter;

              return (
                <div
                  key={entry.id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 hover:bg-[#FDF8FA] transition-colors sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#171315]">
                        {formatDisplayDate(entry.date)}
                      </span>
                      <span className="rounded-md bg-[#FAF6F8] border border-[#EFE2E8] px-2 py-0.5 text-[11px] font-medium text-[#473E42]">
                        {entry.channel}
                      </span>
                      {isLinkedPrevious && (
                        <span className="rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] text-[#665B60]">
                          Previous linked pairing
                        </span>
                      )}
                      {typeof entry.rating === 'number' && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF0F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#9E2556]">
                          <Star
                            className="h-3 w-3 fill-[#B83268] text-[#B83268]"
                            aria-hidden="true"
                          />
                          <span>{entry.rating}/5</span>
                        </span>
                      )}
                      <span className="text-xs font-semibold text-[#9E2556]">
                        {label.fullLabel}
                      </span>
                      {entry.issueFlagged && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Needs help
                        </span>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-[#383034]">{entry.note}</p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#73666B]">
                      <span>
                        Logged by{' '}
                        <strong className="font-medium text-[#171315]">{entry.loggedBy}</strong>
                      </span>
                      {entry.loggedByRole && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            isParticipantLog
                              ? 'bg-[#EDF7F2] text-[#215E40]'
                              : 'bg-[#F4EFF1] text-[#665B60]'
                          }`}
                        >
                          {entry.loggedByRole}
                        </span>
                      )}
                      {entry.nextCheckInDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#171315]">
                            Next check-in: {formatDisplayDate(entry.nextCheckInDate)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {entry.nextCheckInDate && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadCheckInIcs({
                            id: entry.id,
                            nextCheckInDate: entry.nextCheckInDate,
                            mentorName: label.mentorName,
                            menteeNames: label.menteeNames,
                            cycle,
                            note: entry.note,
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
                        title="Download .ics reminder for next check-in date"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>.ics</span>
                      </button>
                    )}

                    {canEditCycle && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditCheckIn(entry)}
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
                          aria-label="Edit check-in"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCheckIn(entry)}
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          aria-label="Delete check-in"
                          title="Delete"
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
    </div>
  );
}

