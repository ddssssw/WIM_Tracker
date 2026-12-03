import { CalendarPlus, Check, Pencil } from 'lucide-react';
import { Sponsor } from '../types/sponsor';
import {
  formatDisplayDate,
  formatZar,
  getDaysFromToday,
  getFollowUpUrgency,
  getTodayIsoDate,
} from '../utils/formatters';
import { downloadFollowUpIcs } from '../utils/outreach';

interface NeedsFollowUpSectionProps {
  sponsors: Sponsor[];
  canEdit?: boolean;
  onOpenContactLog: (sponsor: Sponsor) => void;
  onEditSponsor: (sponsor: Sponsor) => void;
  onClearFollowUp: (sponsor: Sponsor) => void;
}

export function NeedsFollowUpSection({
  sponsors,
  canEdit = true,
  onOpenContactLog,
  onEditSponsor,
  onClearFollowUp,
}: NeedsFollowUpSectionProps) {
  const today = getTodayIsoDate();

  const dueSponsors = sponsors
    .filter((s) => {
      const urgency = getFollowUpUrgency(s.nextFollowUpDate, today);
      return urgency === 'overdue' || urgency === 'due_today';
    })
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  if (dueSponsors.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Needs follow-up"
      className="overflow-hidden rounded-2xl border border-[#EED8E2] bg-white/90 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            Needs follow-up
          </h2>
          <span className="font-mono text-xs font-medium text-[#B83268] tabular-nums">
            {dueSponsors.length} due
          </span>
        </div>
        <p className="hidden sm:block text-xs text-[#85787E]">
          Scheduled for today or overdue
        </p>
      </div>

      <ul className="divide-y divide-[#F5EAF0]">
        {dueSponsors.map((sponsor) => {
          const urgency = getFollowUpUrgency(sponsor.nextFollowUpDate, today);
          const daysOverdue = getDaysFromToday(sponsor.nextFollowUpDate, today);

          return (
            <li
              key={sponsor.id}
              className="flex flex-col justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#FDF8FA] sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => onOpenContactLog(sponsor)}
                    className="font-display text-sm font-semibold text-[#171315] hover:text-[#B83268] text-left transition-colors cursor-pointer"
                  >
                    {sponsor.companyName}
                  </button>
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      urgency === 'overdue' ? 'text-[#B83268]' : 'text-[#9A6324]'
                    }`}
                  >
                    {urgency === 'overdue'
                      ? `Overdue ${daysOverdue}d · ${formatDisplayDate(sponsor.nextFollowUpDate)}`
                      : `Due today · ${formatDisplayDate(sponsor.nextFollowUpDate)}`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#73666B]">
                  {sponsor.contactPerson && <span>{sponsor.contactPerson}</span>}
                  {sponsor.contactPerson && sponsor.eventPurpose && (
                    <span aria-hidden="true">·</span>
                  )}
                  {sponsor.eventPurpose && (
                    <span className="truncate max-w-[260px]">{sponsor.eventPurpose}</span>
                  )}
                  {sponsor.assignedToName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Owner: {sponsor.assignedToName}</span>
                    </>
                  )}
                  {sponsor.amountRequested > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#473E42] tabular-nums">
                        {formatZar(sponsor.amountRequested)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenContactLog(sponsor)}
                  className="inline-flex min-h-[34px] items-center rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {canEdit ? 'Log contact' : 'View log'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadFollowUpIcs(sponsor)}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                  aria-label={`Add follow-up calendar reminder for ${sponsor.companyName}`}
                  title="Download calendar reminder (.ics)"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => onEditSponsor(sponsor)}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Edit ${sponsor.companyName}`}
                      title="Edit sponsor"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearFollowUp(sponsor)}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Clear follow-up for ${sponsor.companyName}`}
                      title="Clear follow-up reminder"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
