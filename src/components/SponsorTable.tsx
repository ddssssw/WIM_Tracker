import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Sponsor } from '../types/sponsor';
import {
  formatDisplayDate,
  formatZar,
  getFollowUpUrgency,
  getTodayIsoDate,
} from '../utils/formatters';
import { RolePermissions } from '../utils/permissions';
import { maskEmail, maskPhone } from '../utils/privacy';
import { StatusBadge } from './StatusBadge';

export type SortField =
  | 'companyName'
  | 'status'
  | 'nextFollowUpDate'
  | 'amountRequested'
  | 'amountConfirmed';

export type SortDirection = 'asc' | 'desc';

interface SponsorTableProps {
  sponsors: Sponsor[];
  totalSponsorsCount: number;
  permissions: RolePermissions;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onOpenContactLog: (sponsor: Sponsor) => void;
  onEditSponsor: (sponsor: Sponsor) => void;
  onDeleteSponsor: (sponsor: Sponsor) => void;
  onAddFirstSponsor: () => void;
  onClearFilters: () => void;
  revealedSponsorIds?: Set<string>;
  onRevealSponsorContact?: (sponsor: Sponsor) => void;
}

export function SponsorTable({
  sponsors,
  totalSponsorsCount,
  permissions,
  sortField,
  sortDirection,
  onSort,
  onOpenContactLog,
  onEditSponsor,
  onDeleteSponsor,
  onAddFirstSponsor,
  onClearFilters,
  revealedSponsorIds,
  onRevealSponsorContact,
}: SponsorTableProps) {
  const today = getTodayIsoDate();

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 text-[#A5989E]" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#B83268]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#B83268]" aria-hidden="true" />
    );
  };

  if (totalSponsorsCount === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E6CFD9] bg-white/80 px-6 py-16 text-center">
        <h3 className="font-display text-base font-semibold text-[#171315]">
          No sponsors tracked yet
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#665B60]">
          {permissions.canCreateSponsor
            ? 'Add your first prospective partner or import an existing sponsorship spreadsheet to begin tracking outreach.'
            : 'Sponsors added by the Chairperson will appear here automatically.'}
        </p>
        {permissions.canCreateSponsor && (
          <div className="mt-6">
            <button
              type="button"
              onClick={onAddFirstSponsor}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add first sponsor
            </button>
          </div>
        )}
      </div>
    );
  }

  if (sponsors.length === 0) {
    return (
      <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 px-6 py-14 text-center">
        <h3 className="font-display text-sm font-semibold text-[#171315]">
          No matching sponsors
        </h3>
        <p className="mt-1 text-xs text-[#665B60]">
          Try adjusting your search query, status, owner, or event selection.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#B83268] hover:bg-[#FAF6F8] transition-colors cursor-pointer"
        >
          Clear all filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/90 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#F3E6EC] bg-[#FAF6F8]/80 text-xs font-medium text-[#73666B]">
                <th className="px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => onSort('companyName')}
                    className="inline-flex items-center gap-1.5 hover:text-[#171315] cursor-pointer"
                  >
                    <span>Company</span>
                    {renderSortIcon('companyName')}
                  </button>
                </th>
                <th className="px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => onSort('status')}
                    className="inline-flex items-center gap-1.5 hover:text-[#171315] cursor-pointer"
                  >
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-5 py-3.5">Event / tier</th>
                <th className="px-5 py-3.5">Contacted</th>
                {permissions.canViewFollowUps && (
                  <th className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onSort('nextFollowUpDate')}
                      className="inline-flex items-center gap-1.5 hover:text-[#171315] cursor-pointer"
                    >
                      <span>Follow-up</span>
                      {renderSortIcon('nextFollowUpDate')}
                    </button>
                  </th>
                )}
                <th className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('amountRequested')}
                    className="inline-flex items-center gap-1.5 hover:text-[#171315] cursor-pointer"
                  >
                    <span>Requested</span>
                    {renderSortIcon('amountRequested')}
                  </button>
                </th>
                <th className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('amountConfirmed')}
                    className="inline-flex items-center gap-1.5 hover:text-[#171315] cursor-pointer"
                  >
                    <span>Confirmed</span>
                    {renderSortIcon('amountConfirmed')}
                  </button>
                </th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EAF0]">
              {sponsors.map((sponsor) => {
                const urgency = getFollowUpUrgency(sponsor.nextFollowUpDate, today);
                const extraCount = sponsor.additionalContacts?.length ?? 0;
                const canEdit = permissions.canEditSponsor(sponsor);
                const canDelete = permissions.canDeleteSponsor(sponsor);
                const showPaymentMeta =
                  sponsor.paymentStage &&
                  sponsor.paymentStage !== 'Not applicable' &&
                  (sponsor.status === 'Confirmed' ||
                    sponsor.paymentStage === 'Paid / Received' ||
                    sponsor.paymentStage === 'MOU signed' ||
                    sponsor.paymentStage === 'Invoice sent');

                return (
                  <tr
                    key={sponsor.id}
                    className="transition-colors hover:bg-[#FDF8FA]"
                  >
                    <td className="px-5 py-4 align-top">
                      <button
                        type="button"
                        onClick={() => onOpenContactLog(sponsor)}
                        className="text-left font-display font-medium text-[#171315] hover:text-[#B83268] transition-colors cursor-pointer"
                      >
                        {sponsor.companyName}
                      </button>
                      <div className="mt-0.5 text-xs text-[#73666B]">
                        {sponsor.contactPerson || '—'}
                        {extraCount > 0 && (
                          <span className="ml-1 text-[#968B90]">+{extraCount}</span>
                        )}
                      </div>
                      {(sponsor.email || sponsor.phone) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#665B60]">
                          {(() => {
                            const isMasked =
                              permissions.canMaskPersonalDetails &&
                              !revealedSponsorIds?.has(sponsor.id);
                            return (
                              <>
                                <span>
                                  {sponsor.email
                                    ? isMasked
                                      ? maskEmail(sponsor.email)
                                      : sponsor.email
                                    : ''}
                                  {sponsor.email && sponsor.phone ? ' · ' : ''}
                                  {sponsor.phone
                                    ? isMasked
                                      ? maskPhone(sponsor.phone)
                                      : sponsor.phone
                                    : ''}
                                </span>
                                {isMasked && onRevealSponsorContact && (
                                  <button
                                    type="button"
                                    onClick={() => onRevealSponsorContact(sponsor)}
                                    className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-1.5 py-0.5 text-[10px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3" aria-hidden="true" />
                                    Reveal
                                  </button>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      )}
                      {sponsor.assignedToName && (
                        <div className="mt-0.5 text-[11px] text-[#968B90]">
                          Owner: {sponsor.assignedToName}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 align-top">
                      <StatusBadge status={sponsor.status} />
                    </td>

                    <td className="px-5 py-4 align-top">
                      <p className="max-w-[210px] text-sm text-[#383034]">
                        {sponsor.eventPurpose || '—'}
                      </p>
                      {(sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None') && (
                        <p className="mt-0.5 text-[11px] text-[#968B90]">
                          {sponsor.sponsorshipTier} tier
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 align-top font-mono text-xs text-[#665B60] whitespace-nowrap tabular-nums">
                      <div>{formatDisplayDate(sponsor.dateLastContacted)}</div>
                      {sponsor.dateFirstContacted && (
                        <div className="mt-0.5 text-[11px] text-[#968B90]">
                          First: {formatDisplayDate(sponsor.dateFirstContacted)}
                        </div>
                      )}
                    </td>

                    {permissions.canViewFollowUps && (
                      <td className="px-5 py-4 align-top whitespace-nowrap">
                        {sponsor.nextFollowUpDate ? (
                          <div>
                            <span
                              className={`font-mono text-xs font-medium tabular-nums ${
                                urgency === 'overdue'
                                  ? 'text-[#B83268]'
                                  : urgency === 'due_today'
                                    ? 'text-[#9A6324]'
                                    : 'text-[#383034]'
                              }`}
                            >
                              {formatDisplayDate(sponsor.nextFollowUpDate)}
                            </span>
                            {urgency === 'overdue' && (
                              <div className="mt-0.5 text-[11px] font-medium text-[#B83268]">
                                Overdue
                              </div>
                            )}
                            {urgency === 'due_today' && (
                              <div className="mt-0.5 text-[11px] font-medium text-[#9A6324]">
                                Due today
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#968B90]">—</span>
                        )}
                      </td>
                    )}

                    <td className="px-5 py-4 align-top text-right font-mono text-sm text-[#383034] tabular-nums whitespace-nowrap">
                      {formatZar(sponsor.amountRequested)}
                    </td>

                    <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                      <div className="font-mono text-sm font-medium text-[#B83268] tabular-nums">
                        {formatZar(sponsor.amountConfirmed)}
                      </div>
                      {showPaymentMeta && (
                        <div
                          className={`mt-0.5 text-[11px] font-medium ${
                            sponsor.paymentStage === 'Paid / Received'
                              ? 'text-[#215E40]'
                              : 'text-[#85787E]'
                          }`}
                        >
                          {sponsor.paymentStage}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenContactLog(sponsor)}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9E2556] bg-[#FDF0F5] hover:bg-[#F9DCE8] transition-colors cursor-pointer"
                          title="View & add contact log"
                        >
                          Log ({sponsor.contactLogs.length})
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditSponsor(sponsor)}
                            className="rounded-lg p-1.5 text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                            aria-label={`Edit ${sponsor.companyName}`}
                            title="Edit sponsor"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteSponsor(sponsor)}
                            className="rounded-lg p-1.5 text-[#85787E] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                            aria-label={`Delete ${sponsor.companyName}`}
                            title="Delete sponsor"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {sponsors.map((sponsor) => {
          const urgency = getFollowUpUrgency(sponsor.nextFollowUpDate, today);
          const canEdit = permissions.canEditSponsor(sponsor);
          const canDelete = permissions.canDeleteSponsor(sponsor);

          return (
            <article
              key={sponsor.id}
              className="rounded-2xl border border-[#EFE2E8] bg-white/90 p-4 shadow-[0_1px_2px_rgba(23,19,21,0.03)] space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenContactLog(sponsor)}
                    className="text-left font-display text-base font-semibold text-[#171315] hover:text-[#B83268] cursor-pointer"
                  >
                    {sponsor.companyName}
                  </button>
                  {sponsor.contactPerson && (
                    <p className="mt-0.5 text-xs text-[#665B60]">{sponsor.contactPerson}</p>
                  )}
                  {(sponsor.email || sponsor.phone) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#73666B]">
                      {(() => {
                        const isMasked =
                          permissions.canMaskPersonalDetails &&
                          !revealedSponsorIds?.has(sponsor.id);
                        return (
                          <>
                            <span>
                              {sponsor.email
                                ? isMasked
                                  ? maskEmail(sponsor.email)
                                  : sponsor.email
                                : ''}
                              {sponsor.email && sponsor.phone ? ' · ' : ''}
                              {sponsor.phone
                                ? isMasked
                                  ? maskPhone(sponsor.phone)
                                  : sponsor.phone
                                : ''}
                            </span>
                            {isMasked && onRevealSponsorContact && (
                              <button
                                type="button"
                                onClick={() => onRevealSponsorContact(sponsor)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-1.5 py-0.5 text-[10px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                Reveal
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                  {sponsor.assignedToName && (
                    <p className="mt-0.5 text-[11px] text-[#85787E]">
                      Owner: {sponsor.assignedToName}
                    </p>
                  )}
                </div>
                <StatusBadge status={sponsor.status} compact />
              </div>

              {(sponsor.eventPurpose ||
                (sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None')) && (
                <p className="text-xs text-[#383034]">
                  {sponsor.eventPurpose}
                  {sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None'
                    ? ` · ${sponsor.sponsorshipTier}`
                    : ''}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 border-t border-b border-[#F3E6EC] py-3 text-xs">
                <div>
                  <span className="text-[#85787E]">Requested</span>
                  <p className="mt-0.5 font-mono text-sm font-medium text-[#171315] tabular-nums">
                    {formatZar(sponsor.amountRequested)}
                  </p>
                </div>
                <div>
                  <span className="text-[#85787E]">Confirmed</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#B83268] tabular-nums">
                    {formatZar(sponsor.amountConfirmed)}
                  </p>
                  {sponsor.paymentStage && sponsor.paymentStage !== 'Not applicable' && (
                    <p className="text-[11px] text-[#73666B]">{sponsor.paymentStage}</p>
                  )}
                </div>
                <div>
                  <span className="text-[#85787E]">Last contacted</span>
                  <p className="mt-0.5 font-mono text-[#383034]">
                    {formatDisplayDate(sponsor.dateLastContacted)}
                  </p>
                </div>
                {permissions.canViewFollowUps && (
                  <div>
                    <span className="text-[#85787E]">Follow-up</span>
                    <p
                      className={`mt-0.5 font-mono font-medium ${
                        urgency === 'overdue'
                          ? 'text-[#B83268]'
                          : urgency === 'due_today'
                            ? 'text-[#9A6324]'
                            : 'text-[#383034]'
                      }`}
                    >
                      {formatDisplayDate(sponsor.nextFollowUpDate)}
                      {urgency === 'overdue'
                        ? ' (Overdue)'
                        : urgency === 'due_today'
                          ? ' (Today)'
                          : ''}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenContactLog(sponsor)}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#FDF0F5] px-3 py-2 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors cursor-pointer"
                >
                  Log ({sponsor.contactLogs.length})
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onEditSponsor(sponsor)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#383034] hover:text-[#171315] transition-colors cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteSponsor(sponsor)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#EAD9E0] bg-white text-[#85787E] hover:border-rose-200 hover:text-rose-700 transition-colors cursor-pointer"
                    aria-label={`Delete ${sponsor.companyName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
