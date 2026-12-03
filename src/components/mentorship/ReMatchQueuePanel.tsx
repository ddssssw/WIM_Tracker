import { useState } from 'react';
import {
  CheckCircle2,
  HeartHandshake,
  Lock,
  PauseCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  MentorshipPairing,
  MentorshipPerson,
  PAIRING_OUTCOMES,
  PairingOutcome,
  ReMatchRequest,
} from '../../types/mentorship';
import { formatDisplayDate } from '../../utils/formatters';
import { formatPairingLabel } from '../../utils/mentorship';

interface ReMatchQueuePanelProps {
  requests: ReMatchRequest[];
  pairings: MentorshipPairing[];
  peopleById: Map<string, MentorshipPerson>;
  cycle: string;
  isCycleArchived: boolean;
  onAction: (
    requestId: string,
    action: {
      kind: 'pause' | 'end' | 'resolve_with_replacement';
      outcome?: PairingOutcome;
    }
  ) => Promise<void>;
  onOpenSuggestedMatchForPairing: (pairing: MentorshipPairing) => void;
}

export function ReMatchQueuePanel({
  requests,
  pairings,
  peopleById,
  cycle,
  isCycleArchived,
  onAction,
  onOpenSuggestedMatchForPairing,
}: ReMatchQueuePanelProps) {
  const [showResolved, setShowResolved] = useState(false);
  const [outcomeByReq, setOutcomeByReq] = useState<Record<string, PairingOutcome>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const pairingsById = new Map(pairings.map((p) => [p.id, p]));
  const cycleRequests = requests.filter((r) => r.cycle === cycle);
  const openCount = cycleRequests.filter((r) => r.status !== 'Resolved').length;
  const visibleRequests = showResolved
    ? cycleRequests
    : cycleRequests.filter((r) => r.status !== 'Resolved');

  const handleAction = async (
    requestId: string,
    kind: 'pause' | 'end',
    outcome?: PairingOutcome
  ) => {
    setBusyId(requestId);
    setFeedback('');
    try {
      await onAction(requestId, { kind, outcome });
      setFeedback(
        kind === 'pause'
          ? 'Pairing paused for sensitive follow-up.'
          : `Pairing ended (${outcome ?? 'ended'}) and re-match request resolved.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update re-match request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E5B8CB] bg-white/92 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_14px_34px_-16px_rgba(184,50,104,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2DCE6] bg-[#FFF8FB] px-6 py-4">
        <div className="flex items-start gap-2.5">
          <RefreshCw className="mt-0.5 h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Re-match requests queue ({openCount} active)
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-medium text-[#9E2556]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Chairperson &amp; Mentorship Lead only
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Reasons and private notes are strictly hidden from the other pairing partner and view-only roles.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowResolved((prev) => !prev)}
          className="min-h-[34px] rounded-xl border border-[#EAD9E0] bg-white px-3 py-1 text-xs font-medium text-[#473E42] hover:border-[#B83268] cursor-pointer"
        >
          {showResolved ? 'Hide resolved' : `Show resolved (${cycleRequests.length - openCount})`}
        </button>
      </div>

      {/* Sensitive Handling Guidance Banner */}
      <div className="flex items-start gap-2.5 border-b border-[#F3E6EC] bg-[#FAF6F8] px-6 py-3 text-xs text-[#473E42]">
        <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-[#B83268]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-[#171315]">Handling re-matches sensitively:</strong> Keep reasons
          confidential and blame-free. Acknowledge both people’s time, check in briefly if needed,
          pause or end the current pairing with an objective outcome, and link a new match below so
          prior check-in history remains preserved.
        </p>
      </div>

      {feedback && (
        <div className="border-b border-[#F3E6EC] bg-emerald-50 px-6 py-2.5 text-xs text-emerald-800">
          {feedback}
        </div>
      )}

      {visibleRequests.length === 0 ? (
        <div className="px-6 py-7 text-xs text-[#73666B]">
          No {showResolved ? '' : 'open '}re-match requests for cycle {cycle}.
        </div>
      ) : (
        <div className="divide-y divide-[#F5EAF0]">
          {visibleRequests.map((req) => {
            const pairing = pairingsById.get(req.pairingId);
            const label = pairing
              ? formatPairingLabel(pairing, peopleById)
              : { fullLabel: 'Pairing record', mentorName: 'Mentor', menteeNames: [] };
            const selectedOutcome = outcomeByReq[req.id] ?? 're-matched';
            const isBusy = busyId === req.id;

            return (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-4 px-6 py-4 lg:flex-row lg:items-start"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#171315]">
                      {label.fullLabel}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                        req.status === 'Resolved'
                          ? 'bg-[#EDF7F2] text-[#215E40]'
                          : req.status === 'Paused'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-[#FDF0F5] text-[#9E2556]'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span className="rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                      Reason: {req.reason}
                    </span>
                    {req.resolutionOutcome && (
                      <span className="rounded-md bg-[#F4EFF1] px-2 py-0.5 text-[11px] capitalize text-[#473E42]">
                        Outcome: {req.resolutionOutcome}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#665B60]">
                    Requested on {formatDisplayDate(req.createdAt.slice(0, 10))} by{' '}
                    <strong className="text-[#171315]">{req.requesterName}</strong> ({req.requesterRole})
                    {pairing ? ` · Pairing currently ${pairing.status}` : ''}
                  </p>

                  {req.privateNote && (
                    <p className="rounded-xl border border-[#F3E6EC] bg-[#FAF6F8] px-3 py-2 text-xs text-[#383034]">
                      Private note: {req.privateNote}
                    </p>
                  )}
                </div>

                {req.status !== 'Resolved' && !isCycleArchived && pairing && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pairing.status === 'active' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(req.id, 'pause')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pause pairing</span>
                      </button>
                    )}

                    <div className="inline-flex items-center rounded-lg border border-[#EAD9E0] bg-white p-0.5">
                      <select
                        aria-label={`Outcome for ${label.fullLabel}`}
                        value={selectedOutcome}
                        onChange={(e) =>
                          setOutcomeByReq((prev) => ({
                            ...prev,
                            [req.id]: e.target.value as PairingOutcome,
                          }))
                        }
                        className="rounded-md bg-transparent px-2 py-1 text-xs capitalize text-[#171315] focus:outline-none"
                      >
                        {PAIRING_OUTCOMES.map((out) => (
                          <option key={out} value={out}>
                            {out}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(req.id, 'end', selectedOutcome)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#FAF0F4] px-2.5 py-1 text-xs font-medium text-[#9E2556] hover:bg-[#F3DCE6] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>End pairing</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onOpenSuggestedMatchForPairing(pairing)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#B83268] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Suggested matches &amp; re-match</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
