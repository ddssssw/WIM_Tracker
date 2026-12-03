import { useMemo, useState } from 'react';
import { Download, Eye, Lock, MailPlus, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { MentorshipCycleBar } from '../../components/mentorship/MentorshipCycleBar';
import { PersonalInfoBanner } from '../../components/privacy/PersonalInfoBanner';
import {
  MENTORSHIP_ROLES,
  MentorshipPerson,
  MentorshipPersonStatus,
  MentorshipRole,
  MentorshipSettings,
  PERSON_STATUSES,
} from '../../types/mentorship';
import { redactPersonPersonalDetails } from '../../utils/mentorship';
import { maskEmail, maskPhone } from '../../utils/privacy';

interface MentorshipPeoplePageProps {
  people: MentorshipPerson[];
  settings: MentorshipSettings;
  canManageMentorship: boolean;
  canViewPersonalDetails: boolean;
  canMaskPersonalDetails?: boolean;
  revealedPersonIds?: Set<string>;
  onRevealPersonContact?: (person: MentorshipPerson) => void;
  registeredEmails?: string[];
  pendingInvitePersonIds?: string[];
  initialRoleFilter?: MentorshipRole | 'All';
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycle: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
  onOpenPersonDrawer: (person: MentorshipPerson) => void;
  onAddPerson: () => void;
  onEditPerson: (person: MentorshipPerson) => void;
  onDeletePerson: (person: MentorshipPerson) => void;
  onInvitePerson?: (person: MentorshipPerson) => void;
  onOpenCsvImport: () => void;
  onExportCsv: () => void;
  onDownloadTemplate: () => void;
}

const STATUS_STYLE: Record<MentorshipPersonStatus, string> = {
  active: 'bg-[#EDF7F2] text-[#215E40]',
  unmatched: 'bg-[#FDF0F5] text-[#9E2556]',
  applied: 'bg-amber-50 text-amber-800 border border-amber-200',
  withdrawn: 'bg-[#F4EFF1] text-[#665B60]',
};

export function MentorshipPeoplePage({
  people,
  settings,
  canManageMentorship,
  canViewPersonalDetails,
  canMaskPersonalDetails = false,
  revealedPersonIds,
  onRevealPersonContact,
  registeredEmails = [],
  pendingInvitePersonIds = [],
  initialRoleFilter = 'All',
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
  onOpenPersonDrawer,
  onAddPerson,
  onEditPerson,
  onDeletePerson,
  onInvitePerson,
  onOpenCsvImport,
  onExportCsv,
  onDownloadTemplate,
}: MentorshipPeoplePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<MentorshipRole | 'All'>(initialRoleFilter);
  const [statusFilter, setStatusFilter] = useState<MentorshipPersonStatus | 'All'>('All');
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [fieldFilter, setFieldFilter] = useState<string>('All');
  const isCycleArchived = (settings.archivedCycles ?? []).includes(settings.activeCycle);
  const canEditCycle = canManageMentorship && !isCycleArchived;

  const registeredEmailSet = useMemo(
    () => new Set(registeredEmails.map((e) => e.trim().toLowerCase())),
    [registeredEmails]
  );
  const pendingInviteSet = useMemo(
    () => new Set(pendingInvitePersonIds),
    [pendingInvitePersonIds]
  );

  const cyclePeople = useMemo(
    () => people.filter((p) => p.cycle === settings.activeCycle),
    [people, settings.activeCycle]
  );

  const distinctYears = useMemo(
    () =>
      Array.from(
        new Set(cyclePeople.map((p) => p.yearOfStudy.trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [cyclePeople]
  );

  const distinctFields = useMemo(
    () =>
      Array.from(
        new Set(cyclePeople.map((p) => p.fieldDiscipline.trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [cyclePeople]
  );

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cyclePeople
      .filter((person) => {
        if (roleFilter !== 'All' && person.role !== roleFilter) return false;
        if (statusFilter !== 'All' && person.status !== statusFilter) return false;
        if (yearFilter !== 'All' && person.yearOfStudy.trim() !== yearFilter) return false;
        if (fieldFilter !== 'All' && person.fieldDiscipline.trim() !== fieldFilter) return false;

        if (q) {
          const safe = redactPersonPersonalDetails(person, canViewPersonalDetails);
          const haystack = [
            safe.fullName,
            safe.email,
            safe.fieldDiscipline,
            safe.interests.join(' '),
            safe.yearOfStudy,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [
    cyclePeople,
    roleFilter,
    statusFilter,
    yearFilter,
    fieldFilter,
    searchQuery,
    canViewPersonalDetails,
  ]);

  const hasFilters =
    searchQuery.trim() !== '' ||
    roleFilter !== 'All' ||
    statusFilter !== 'All' ||
    yearFilter !== 'All' ||
    fieldFilter !== 'All';

  return (
    <div className="space-y-5">
      <MentorshipCycleBar
        cycles={settings.cycles}
        activeCycle={settings.activeCycle}
        archivedCycles={settings.archivedCycles}
        canManage={canManageMentorship}
        onSelectCycle={onSelectCycle}
        onAddCycle={onAddCycle}
        onOpenPublicFormPreview={onOpenPublicFormPreview}
      />

      <PersonalInfoBanner />

      {isCycleArchived && (
        <div className="rounded-2xl border border-[#E5D6DD] bg-[#FAF5F7] px-5 py-3 text-xs text-[#4F4248]">
          Cycle <strong className="text-[#171315]">{settings.activeCycle}</strong> is archived.
          Participant records are read-only.
        </div>
      )}

      {/* Action & CSV Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#665B60]">
          Showing <span className="font-mono font-semibold text-[#171315]">{filteredPeople.length}</span>{' '}
          of <span className="font-mono font-semibold text-[#171315]">{cyclePeople.length}</span>{' '}
          participants in {settings.activeCycle}
          {!canViewPersonalDetails && (
            <span className="ml-2 inline-flex items-center gap-1 text-[#9E2556]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {canMaskPersonalDetails
                ? 'Contacts masked by default (reveals logged)'
                : 'Personal details hidden'}
            </span>
          )}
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
            <span>Export CSV</span>
          </button>

          {canEditCycle && (
            <button
              type="button"
              onClick={onAddPerson}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add person</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-4 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#968B90]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                canViewPersonalDetails
                  ? 'Search name, email, field, interests...'
                  : 'Search name, field, interests...'
              }
              className="w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] pl-9 pr-3 py-2 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as MentorshipRole | 'All')}
            className="md:col-span-2 min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] capitalize focus:border-[#B83268] focus:bg-white focus:outline-none"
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
            onChange={(e) => setStatusFilter(e.target.value as MentorshipPersonStatus | 'All')}
            className="md:col-span-2 min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] capitalize focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All statuses</option>
            {PERSON_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by year of study"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="md:col-span-2 min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All years</option>
            {distinctYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by field"
            value={fieldFilter}
            onChange={(e) => setFieldFilter(e.target.value)}
            className="md:col-span-2 min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
          >
            <option value="All">All fields</option>
            {distinctFields.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setRoleFilter('All');
                setStatusFilter('All');
                setYearFilter('All');
                setFieldFilter('All');
              }}
              className="text-xs font-medium text-[#B83268] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* People Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        {filteredPeople.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#73666B]">
            No mentors or mentees match the current filters for {settings.activeCycle}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#EFE2E8] bg-[#FAF6F8] text-[#665B60]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Participant</th>
                  <th className="px-4 py-3.5 font-semibold">Role</th>
                  <th className="px-4 py-3.5 font-semibold">Field & Year</th>
                  <th className="px-4 py-3.5 font-semibold">Interests</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  {(canViewPersonalDetails || canMaskPersonalDetails) && (
                    <th className="px-4 py-3.5 font-semibold">Contact</th>
                  )}
                  {canEditCycle && <th className="px-5 py-3.5 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EAF0]">
                {filteredPeople.map((person) => {
                  const safe = redactPersonPersonalDetails(person, canViewPersonalDetails);
                  const isRevealed = Boolean(revealedPersonIds?.has(person.id));
                  const showContactCol = canViewPersonalDetails || canMaskPersonalDetails;
                  const isPortalActive = registeredEmailSet.has(
                    person.email.trim().toLowerCase()
                  );
                  const isInvited = pendingInviteSet.has(person.id);
                  return (
                    <tr
                      key={person.id}
                      onClick={() => onOpenPersonDrawer(person)}
                      className="hover:bg-[#FDF8FA] transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display text-sm font-semibold text-[#171315]">
                            {safe.fullName}
                          </p>
                          {person.anonymised && (
                            <span className="rounded-md bg-[#F4EFF1] px-1.5 py-0.5 text-[10px] font-medium text-[#665B60]">
                              Anonymised
                            </span>
                          )}
                          {canManageMentorship && !person.anonymised && isPortalActive && (
                            <span className="rounded-md bg-[#EDF7F2] px-1.5 py-0.5 text-[10px] font-medium text-[#215E40]">
                              Portal active
                            </span>
                          )}
                          {canManageMentorship && !person.anonymised && !isPortalActive && isInvited && (
                            <span className="rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              Invited
                            </span>
                          )}
                        </div>
                        {safe.availability && (
                          <p className="mt-0.5 text-[11px] text-[#85787E]">
                            {safe.availability}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-md border border-[#EFE2E8] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                          {safe.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#383034]">
                        <p className="font-medium text-[#171315]">
                          {safe.fieldDiscipline || '—'}
                        </p>
                        <p className="text-[11px] text-[#85787E]">{safe.yearOfStudy || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {safe.interests.length > 0 ? (
                            safe.interests.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-[#FAF6F8] px-2 py-0.5 text-[11px] text-[#473E42]"
                              >
                                {tag}
                              </span>
                            ))
                          ) : (
                            <span className="text-[#968B90]">—</span>
                          )}
                          {safe.interests.length > 3 && (
                            <span className="text-[11px] text-[#85787E]">
                              +{safe.interests.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                            STATUS_STYLE[safe.status]
                          }`}
                        >
                          {safe.status}
                        </span>
                      </td>
                      {showContactCol && (
                        <td className="px-4 py-3.5 text-[#473E42]">
                          {person.anonymised ? (
                            <span className="text-[11px] text-[#85787E]">Redacted under POPIA</span>
                          ) : canViewPersonalDetails || isRevealed ? (
                            <div>
                              <p className="truncate max-w-[180px]">{person.email}</p>
                              {person.phone && (
                                <p className="text-[11px] text-[#85787E]">{person.phone}</p>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2 max-w-[230px]">
                              <div className="min-w-0">
                                <p className="truncate text-[#665B60]">
                                  {maskEmail(person.email)}
                                </p>
                                {person.phone && (
                                  <p className="text-[11px] text-[#85787E]">
                                    {maskPhone(person.phone)}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRevealPersonContact?.(person);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2 py-1 text-[11px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] shrink-0 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                Reveal
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                      {canEditCycle && (
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {onInvitePerson && !isPortalActive && !person.anonymised && (
                              <button
                                type="button"
                                onClick={() => onInvitePerson(person)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FDF0F5] px-2.5 text-[11px] font-medium text-[#9E2556] hover:bg-[#F9DCE8] transition-colors cursor-pointer"
                                title={
                                  isInvited
                                    ? `Resend invite link to ${person.fullName}`
                                    : `Invite ${person.fullName} to check-in portal`
                                }
                              >
                                <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isInvited ? 'Resend' : 'Invite'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditPerson(person)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#85787E] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
                              aria-label={`Edit ${person.fullName}`}
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePerson(person)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#85787E] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              aria-label={`Delete ${person.fullName}`}
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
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

