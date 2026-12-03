import { CalendarPlus, Check, Mail, Pencil } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { AuthUser } from '../types/auth';
import { Sponsor } from '../types/sponsor';
import {
  formatDisplayDate,
  formatZar,
  getDaysFromToday,
  getFollowUpUrgency,
  getTodayIsoDate,
} from '../utils/formatters';
import { buildSponsorMailtoUrl, downloadFollowUpIcs } from '../utils/outreach';
import { RolePermissions } from '../utils/permissions';

interface FollowUpsPageProps {
  sponsors: Sponsor[];
  currentUser: AuthUser;
  permissions: RolePermissions;
  onOpenContactLog: (sponsor: Sponsor) => void;
  onEditSponsor: (sponsor: Sponsor) => void;
  onClearFollowUp: (sponsor: Sponsor) => void;
}

export function FollowUpsPage({
  sponsors,
  currentUser,
  permissions,
  onOpenContactLog,
  onEditSponsor,
  onClearFollowUp,
}: FollowUpsPageProps) {
  const today = getTodayIsoDate();

  const overdue = sponsors
    .filter((s) => getFollowUpUrgency(s.nextFollowUpDate, today) === 'overdue')
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const dueToday = sponsors
    .filter((s) => getFollowUpUrgency(s.nextFollowUpDate, today) === 'due_today')
    .sort((a, b) => a.companyName.localeCompare(b.companyName));

  const upcoming = sponsors
    .filter((s) => getFollowUpUrgency(s.nextFollowUpDate, today) === 'upcoming')
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const unscheduled = sponsors
    .filter(
      (s) =>
        !s.nextFollowUpDate &&
        s.status !== 'Confirmed' &&
        s.status !== 'Declined'
    )
    .sort((a, b) => a.companyName.localeCompare(b.companyName));

  const renderBucket = (
    title: string,
    subtitle: string,
    items: Sponsor[],
    tone: 'overdue' | 'today' | 'upcoming' | 'unscheduled'
  ) => (
    <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
      <div className="flex items-baseline justify-between gap-2 border-b border-[#F3E6EC] px-6 py-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-[#73666B]">{subtitle}</p>
        </div>
        <span className="font-mono text-xs text-[#85787E] tabular-nums">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <p className="px-6 py-6 text-xs text-[#85787E]">No sponsors in this queue.</p>
      ) : (
        <div className="divide-y divide-[#F5EAF0]">
          {items.map((sponsor) => {
            const daysDelta = getDaysFromToday(sponsor.nextFollowUpDate, today);
            const canEdit = permissions.canEditSponsor(sponsor);

            return (
              <div
                key={sponsor.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 transition-colors hover:bg-[#FDF8FA] sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenContactLog(sponsor)}
                      className="font-display text-sm font-semibold text-[#171315] hover:text-[#B83268] text-left transition-colors cursor-pointer"
                    >
                      {sponsor.companyName}
                    </button>
                    <StatusBadge status={sponsor.status} compact />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#665B60]">
                    {sponsor.contactPerson && <span>{sponsor.contactPerson}</span>}
                    {sponsor.contactPerson && sponsor.eventPurpose && (
                      <span aria-hidden="true">·</span>
                    )}
                    {sponsor.eventPurpose && <span>{sponsor.eventPurpose}</span>}
                    {sponsor.assignedToName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Owner: {sponsor.assignedToName}</span>
                      </>
                    )}
                    {sponsor.amountRequested > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-[#171315] tabular-nums">
                          {formatZar(sponsor.amountRequested)}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="text-xs font-medium">
                    {tone === 'overdue' && (
                      <span className="text-[#B83268]">
                        Overdue by {daysDelta} {daysDelta === 1 ? 'day' : 'days'} ·{' '}
                        {formatDisplayDate(sponsor.nextFollowUpDate)}
                      </span>
                    )}
                    {tone === 'today' && (
                      <span className="text-[#9A6324]">
                        Due today · {formatDisplayDate(sponsor.nextFollowUpDate)}
                      </span>
                    )}
                    {tone === 'upcoming' && (
                      <span className="font-mono text-[#665B60] tabular-nums">
                        Scheduled {formatDisplayDate(sponsor.nextFollowUpDate)}
                      </span>
                    )}
                    {tone === 'unscheduled' && (
                      <span className="text-[#85787E]">
                        No follow-up date · Last contacted{' '}
                        {formatDisplayDate(sponsor.dateLastContacted)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenContactLog(sponsor)}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {permissions.canLogContact ? 'Log contact' : 'View log'}
                  </button>
                  {permissions.canLogContact && (
                    <a
                      href={buildSponsorMailtoUrl(
                        sponsor,
                        sponsor.status === 'Not contacted' ? 'initial_pitch' : 'follow_up',
                        currentUser.displayName
                      )}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors"
                      aria-label={`Draft email to ${sponsor.companyName}`}
                      title="Draft follow-up email"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {sponsor.nextFollowUpDate && (
                    <button
                      type="button"
                      onClick={() => downloadFollowUpIcs(sponsor)}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Download calendar reminder for ${sponsor.companyName}`}
                      title="Download calendar reminder (.ics)"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onEditSponsor(sponsor)}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Edit ${sponsor.companyName}`}
                      title="Edit sponsor"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {sponsor.nextFollowUpDate && canEdit && (
                    <button
                      type="button"
                      onClick={() => onClearFollowUp(sponsor)}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                      aria-label={`Clear follow-up for ${sponsor.companyName}`}
                      title="Clear reminder"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      {renderBucket(
        'Overdue',
        'Follow-up dates that have passed.',
        overdue,
        'overdue'
      )}
      {renderBucket(
        'Due today',
        'Sponsors scheduled for outreach today.',
        dueToday,
        'today'
      )}
      {renderBucket(
        'Upcoming',
        'Future scheduled follow-up dates.',
        upcoming,
        'upcoming'
      )}
      {renderBucket(
        'Unscheduled active outreach',
        'Open sponsors without a next follow-up reminder.',
        unscheduled,
        'unscheduled'
      )}
    </div>
  );
}
