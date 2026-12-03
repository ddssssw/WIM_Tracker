import { useEffect, useState } from 'react';
import {
  Award,
  Eye,
  Lock,
  Mail,
  MailPlus,
  Pencil,
  Phone,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { MentorshipPairing, MentorshipPerson } from '../../types/mentorship';
import { formatDisplayDate } from '../../utils/formatters';
import { redactPersonPersonalDetails } from '../../utils/mentorship';
import { maskEmail, maskPhone } from '../../utils/privacy';
import { downloadCompletionCertificatePdf } from '../../utils/reportExport';
import { PersonalInfoBanner } from '../privacy/PersonalInfoBanner';

interface PersonDetailDrawerProps {
  person: MentorshipPerson | null;
  pairings: MentorshipPairing[];
  allPeople: MentorshipPerson[];
  canManage: boolean;
  canViewPersonalDetails: boolean;
  canMaskPersonalDetails?: boolean;
  isContactRevealed?: boolean;
  onRevealContact?: (person: MentorshipPerson) => void;
  canDeletePersonData?: boolean;
  isCycleArchived?: boolean;
  isPortalRegistered?: boolean;
  isInvited?: boolean;
  onClose: () => void;
  onEdit: (person: MentorshipPerson) => void;
  onDelete: (person: MentorshipPerson) => void;
  onDeletePersonData?: (person: MentorshipPerson, typedName: string) => Promise<void>;
  onInvite?: (person: MentorshipPerson) => void;
  onOpenPairings: () => void;
}

const STATUS_BADGE: Record<MentorshipPerson['status'], string> = {
  active: 'bg-[#EDF7F2] text-[#215E40]',
  unmatched: 'bg-[#FDF0F5] text-[#9E2556]',
  applied: 'bg-amber-50 text-amber-800 border border-amber-200',
  withdrawn: 'bg-[#F4EFF1] text-[#665B60]',
};

export function PersonDetailDrawer({
  person,
  pairings,
  allPeople,
  canManage,
  canViewPersonalDetails,
  canMaskPersonalDetails = false,
  isContactRevealed = false,
  onRevealContact,
  canDeletePersonData = false,
  isCycleArchived = false,
  isPortalRegistered = false,
  isInvited = false,
  onClose,
  onEdit,
  onDelete,
  onDeletePersonData,
  onInvite,
  onOpenPairings,
}: PersonDetailDrawerProps) {
  const [eraseOpen, setEraseOpen] = useState(false);
  const [confirmTypedName, setConfirmTypedName] = useState('');
  const [erasing, setErasing] = useState(false);
  const [eraseError, setEraseError] = useState('');

  useEffect(() => {
    setEraseOpen(false);
    setConfirmTypedName('');
    setErasing(false);
    setEraseError('');
  }, [person?.id]);

  if (!person) return null;

  const canEditCycle = canManage && !isCycleArchived;
  const safePerson = redactPersonPersonalDetails(person, canViewPersonalDetails);
  const peopleById = new Map(allPeople.map((p) => [p.id, p]));
  const nameMatchesForErasure =
    confirmTypedName.trim().length > 0 &&
    confirmTypedName.trim() === person.fullName.trim();

  const handleConfirmEraseData = async () => {
    if (!onDeletePersonData || !nameMatchesForErasure || erasing) return;
    setErasing(true);
    setEraseError('');
    try {
      await onDeletePersonData(person, confirmTypedName);
      setEraseOpen(false);
      setConfirmTypedName('');
    } catch (err) {
      setEraseError(err instanceof Error ? err.message : 'Unable to anonymise personal data.');
    } finally {
      setErasing(false);
    }
  };

  const currentPairings = pairings.filter(
    (pairing) =>
      pairing.cycle === person.cycle &&
      (person.role === 'mentor'
        ? pairing.mentorId === person.id
        : pairing.menteeIds.includes(person.id))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171315]/25 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-drawer-title"
    >
      <div className="flex-1" onClick={onClose} />
      <aside className="flex h-full w-full max-w-lg flex-col border-l border-[#EFE2E8] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#F3E6EC] px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="person-drawer-title"
                className="font-display text-base font-semibold text-[#171315]"
              >
                {safePerson.fullName}
              </h2>
              <span className="rounded-md bg-[#FAF6F8] border border-[#EFE2E8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                {safePerson.role}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                  STATUS_BADGE[safePerson.status]
                }`}
              >
                {safePerson.status}
              </span>
              {canManage && isPortalRegistered && (
                <span className="rounded-md bg-[#EDF7F2] px-2 py-0.5 text-[11px] font-medium text-[#215E40]">
                  Portal active
                </span>
              )}
              {canManage && !isPortalRegistered && isInvited && (
                <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  Invited
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#73666B]">
              {safePerson.fieldDiscipline || 'Field unspecified'} ·{' '}
              {safePerson.yearOfStudy || 'Year unspecified'} · Cycle {safePerson.cycle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer shrink-0"
            aria-label="Close participant drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <PersonalInfoBanner compact />

          {isCycleArchived && (
            <div className="rounded-xl border border-[#E5D6DD] bg-[#FAF5F7] px-3.5 py-2.5 text-xs text-[#4F4248]">
              Archived cycle ({person.cycle}) — editing, portal invites, and participant removal
              are locked.
            </div>
          )}

          {/* Personal Contact Details */}
          <section className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#171315]">Personal contact details</h3>
              {!canViewPersonalDetails && !person.anonymised && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9E2556]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {canMaskPersonalDetails && !isContactRevealed ? 'Masked' : 'Restricted'}
                </span>
              )}
            </div>

            {person.anonymised ? (
              <p className="text-xs text-[#665B60]">
                Personal contact details have been deleted/anonymised under POPIA. Anonymised
                pairing and check-in counts remain intact.
              </p>
            ) : canViewPersonalDetails || (canMaskPersonalDetails && isContactRevealed) ? (
              <div className="space-y-2 text-xs text-[#383034]">
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
                  <a
                    href={`mailto:${person.email}`}
                    className="font-medium text-[#B83268] hover:underline"
                  >
                    {person.email}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
                  <span>{person.phone || 'No phone number recorded'}</span>
                </div>
              </div>
            ) : canMaskPersonalDetails ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 text-xs text-[#473E42]">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
                    <span>{maskEmail(person.email)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
                    <span>{person.phone ? maskPhone(person.phone) : 'No phone recorded'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRevealContact?.(person)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Reveal contact
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#73666B]">
                Email, phone number, goals, and private notes are visible only to the Chairperson
                and Mentorship Lead.
              </p>
            )}
          </section>

          {/* Profile & Matching Attributes */}
          <section className="space-y-3 text-xs">
            <div>
              <p className="font-medium text-[#73666B]">Availability</p>
              <p className="mt-0.5 text-[#171315]">
                {safePerson.availability || 'Not specified'}
              </p>
            </div>

            <div>
              <p className="font-medium text-[#73666B]">Interests</p>
              {safePerson.interests.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {safePerson.interests.map((interest) => (
                    <span
                      key={interest}
                      className="rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-2 py-0.5 text-[11px] text-[#383034]"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-[#85787E]">None listed</p>
              )}
            </div>

            {canViewPersonalDetails && (
              <>
                <div>
                  <p className="font-medium text-[#73666B]">Goals</p>
                  <p className="mt-0.5 whitespace-pre-line text-[#171315]">
                    {safePerson.goals || '—'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-[#73666B]">Committee notes</p>
                  <p className="mt-0.5 whitespace-pre-line text-[#171315]">
                    {safePerson.notes || '—'}
                  </p>
                </div>
              </>
            )}
          </section>

          {/* Current Pairing */}
          <section className="space-y-3 border-t border-[#F3E6EC] pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#171315]">
                Current pairing ({person.cycle})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPairings();
                }}
                className="text-xs font-medium text-[#B83268] hover:underline cursor-pointer"
              >
                Open Pairings
              </button>
            </div>

            {currentPairings.length === 0 ? (
              <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-4 py-3 text-xs text-[#73666B]">
                No pairing assigned in {person.cycle} yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {currentPairings.map((pairing) => {
                  const mentor = peopleById.get(pairing.mentorId);
                  const mentees = pairing.menteeIds
                    .map((id) => peopleById.get(id)?.fullName ?? 'Unknown mentee')
                    .join(', ');
                  return (
                    <div
                      key={pairing.id}
                      className="rounded-xl border border-[#EFE2E8] bg-white p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#171315]">
                          {person.role === 'mentor'
                            ? `Mentoring: ${mentees}`
                            : `Mentor: ${mentor?.fullName ?? 'Unknown mentor'}`}
                        </span>
                        <span className="rounded-md bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                          {pairing.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#73666B]">
                        Started {formatDisplayDate(pairing.startDate)}
                        {pairing.endDate ? ` · Ended ${formatDisplayDate(pairing.endDate)}` : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          {/* Chairperson-only POPIA Personal Data Deletion */}
          {canDeletePersonData && !person.anonymised && onDeletePersonData && (
            <section className="space-y-3 border-t border-[#F3E6EC] pt-5">
              <div className="rounded-2xl border border-[#F3D1DE] bg-[#FFF8FB] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#9E2556]">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>POPIA personal data removal (Chairperson only)</span>
                    </h3>
                    <p className="text-xs text-[#665B60]">
                      Removes name, email, phone, notes, and portal credentials while preserving
                      anonymised pairing and check-in counts for reporting.
                    </p>
                  </div>
                  {!eraseOpen && (
                    <button
                      type="button"
                      onClick={() => setEraseOpen(true)}
                      className="shrink-0 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Delete this person&apos;s data
                    </button>
                  )}
                </div>

                {eraseOpen && (
                  <div className="space-y-3 border-t border-[#F2DCE6] pt-3">
                    {eraseError && (
                      <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                        {eraseError}
                      </p>
                    )}
                    <div>
                      <label
                        htmlFor="erase-confirm-name"
                        className="mb-1 block text-xs font-medium text-[#171315]"
                      >
                        Type <strong className="font-mono">{person.fullName}</strong> to confirm
                      </label>
                      <input
                        id="erase-confirm-name"
                        type="text"
                        value={confirmTypedName}
                        onChange={(e) => setConfirmTypedName(e.target.value)}
                        placeholder={person.fullName}
                        className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={erasing}
                        onClick={() => {
                          setEraseOpen(false);
                          setConfirmTypedName('');
                          setEraseError('');
                        }}
                        className="rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#473E42] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!nameMatchesForErasure || erasing}
                        onClick={() => void handleConfirmEraseData()}
                        className="rounded-xl bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-45 cursor-pointer"
                      >
                        {erasing ? 'Anonymising...' : 'Confirm & anonymise personal data'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Footer Actions */}
        {canEditCycle && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E6EC] px-6 py-4">
            <button
              type="button"
              onClick={() => onDelete(person)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {person.status !== 'applied' &&
                person.status !== 'withdrawn' &&
                !person.anonymised && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCompletionCertificatePdf({
                        fullName: person.fullName,
                        role: person.role,
                        cycle: person.cycle,
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                    title="Download printable completion certificate (PDF)"
                  >
                    <Award className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                    <span>Certificate</span>
                  </button>
                )}

              {onInvite && !isPortalRegistered && !person.anonymised && (
                <button
                  type="button"
                  onClick={() => onInvite(person)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5B8CB] bg-[#FDF0F5] px-3.5 py-2 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
                >
                  <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isInvited ? 'Resend invite' : 'Send portal invite'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onEdit(person)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit details</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

