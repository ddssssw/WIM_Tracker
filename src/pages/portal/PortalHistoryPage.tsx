import { AlertTriangle, CalendarPlus, Link2, Star } from 'lucide-react';
import { ScopedPortalData } from '../../types/mentorship';
import { formatDisplayDate } from '../../utils/formatters';
import { downloadCheckInIcs } from '../../utils/mentorship';

interface PortalHistoryPageProps {
  data: ScopedPortalData;
  onGoToCheckIn: () => void;
}

export function PortalHistoryPage({ data, onGoToCheckIn }: PortalHistoryPageProps) {
  const { person, pairing, partners, checkIns } = data;

  if (!person || !pairing) {
    return (
      <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-6 text-center space-y-2 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <h1 className="font-display text-base font-semibold text-[#171315]">No check-in history yet</h1>
        <p className="text-xs text-[#665B60]">
          Past check-ins for your pairing will appear here once you are matched.
        </p>
      </div>
    );
  }

  const mentorName =
    person.role === 'mentor'
      ? person.fullName
      : partners[0]?.fullName ?? 'Mentor';
  const menteeNames =
    person.role === 'mentor'
      ? partners.map((p) => p.fullName)
      : [person.fullName];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h1 className="font-display text-lg font-semibold text-[#171315]">
            Check-in history ({checkIns.length})
          </h1>
          <p className="text-xs text-[#73666B]">
            Past check-ins for your {pairing.cycle} pairing (including linked previous pairings), newest first.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToCheckIn}
          className="inline-flex min-h-[38px] items-center rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
        >
          Log check-in
        </button>
      </div>

      {checkIns.length === 0 ? (
        <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-7 text-center text-xs text-[#665B60] shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          No check-ins recorded for your pairing yet. Tap &ldquo;Log check-in&rdquo; to add your
          first update.
        </div>
      ) : (
        <div className="space-y-3">
          {checkIns.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#171315]">
                    {formatDisplayDate(entry.date)}
                  </span>
                  <span className="rounded-md border border-[#EFE2E8] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-medium text-[#473E42]">
                    {entry.channel}
                  </span>
                  {entry.pairingId !== pairing.id && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] text-[#665B60]">
                      <Link2 className="h-3 w-3" aria-hidden="true" />
                      <span>Previous linked pairing</span>
                    </span>
                  )}
                  {typeof entry.rating === 'number' && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF0F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#9E2556]">
                      <Star className="h-3 w-3 fill-[#B83268] text-[#B83268]" aria-hidden="true" />
                      <span>{entry.rating}/5</span>
                    </span>
                  )}
                  {entry.issueFlagged && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>Committee help requested</span>
                    </span>
                  )}
                </div>

                {entry.nextCheckInDate && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCheckInIcs({
                        id: entry.id,
                        nextCheckInDate: entry.nextCheckInDate,
                        mentorName,
                        menteeNames,
                        cycle: pairing.cycle,
                        note: entry.note,
                      })
                    }
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="h-3 w-3" aria-hidden="true" />
                    <span>.ics</span>
                  </button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                {entry.note}
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#73666B]">
                <span>
                  Logged by {entry.loggedBy}
                  {entry.loggedByRole ? ` (${entry.loggedByRole})` : ''}
                </span>
                {entry.nextCheckInDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#171315]">
                      Next due: {formatDisplayDate(entry.nextCheckInDate)}
                    </span>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
