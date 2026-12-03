import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  History,
  Link2,
  Mail,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  APPLICATION_STATUSES,
  ApplicationReviewerChecklist,
  MentorshipApplication,
  MentorshipApplicationStatus,
  MentorshipPerson,
} from '../../types/mentorship';
import { isValidHttpUrl } from '../../utils/formatters';
import {
  buildDecisionEmailDraft,
  buildMailtoUrl,
  formatDateTimeDisplay,
  redactApplicationPersonalDetails,
} from '../../utils/mentorship';
import { maskEmail, maskPhone } from '../../utils/privacy';
import { PersonalInfoBanner } from '../privacy/PersonalInfoBanner';

interface ApplicationDetailDrawerProps {
  application: MentorshipApplication | null;
  linkedPerson: MentorshipPerson | null;
  canManage: boolean;
  canViewPersonalDetails: boolean;
  canMaskPersonalDetails?: boolean;
  isContactRevealed?: boolean;
  onRevealContact?: (application: MentorshipApplication) => void;
  isCycleArchived?: boolean;
  isPortalRegistered?: boolean;
  isInvited?: boolean;
  reviewerName: string;
  onClose: () => void;
  onUpdateReview: (
    applicationId: string,
    updates: {
      checklist?: ApplicationReviewerChecklist;
      reviewerNotes?: string;
      status?: MentorshipApplicationStatus;
      statusNote?: string;
    }
  ) => Promise<void>;
  onInviteApprovedPerson: (person: MentorshipPerson) => void;
}

const APP_STATUS_STYLE: Record<MentorshipApplicationStatus, string> = {
  Applied: 'bg-[#FDF0F5] text-[#9E2556] border border-[#F2DCE6]',
  'Under review': 'bg-sky-50 text-sky-900 border border-sky-200',
  'Interview needed': 'bg-amber-50 text-amber-900 border border-amber-200',
  Approved: 'bg-[#EDF7F2] text-[#215E40] border border-[#CDE6D8]',
  Rejected: 'bg-rose-50 text-rose-800 border border-rose-200',
  Waitlisted: 'bg-[#F4EFF1] text-[#473E42] border border-[#E5D8DE]',
};

export function ApplicationDetailDrawer({
  application,
  linkedPerson,
  canManage,
  canViewPersonalDetails,
  canMaskPersonalDetails = false,
  isContactRevealed = false,
  onRevealContact,
  isCycleArchived = false,
  isPortalRegistered = false,
  isInvited = false,
  reviewerName,
  onClose,
  onUpdateReview,
  onInviteApprovedPerson,
}: ApplicationDetailDrawerProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  useEffect(() => {
    if (!application) return;
    setNotesDraft(application.reviewerNotes || '');
    setStatusNote('');
    setFeedback('');

    if (application.status === 'Rejected' || application.status === 'Waitlisted') {
      const draft = buildDecisionEmailDraft({
        applicantName: application.fullName,
        role: application.role,
        decision: application.status,
        cycle: application.cycle,
        senderName: reviewerName,
      });
      setEmailSubject(draft.subject);
      setEmailBody(draft.body);
    } else {
      setEmailSubject('');
      setEmailBody('');
    }
  }, [application, reviewerName]);

  if (!application) return null;

  const canEditCycle = canManage && !isCycleArchived;
  const visibleApp = redactApplicationPersonalDetails(application, canViewPersonalDetails);
  const checklist = application.checklist ?? {};

  const menteeChecklistItems: Array<{
    key: keyof ApplicationReviewerChecklist;
    label: string;
  }> = [
    { key: 'confirmedWitsStudent', label: 'Confirmed Wits student' },
    { key: 'answersComplete', label: 'Answers complete' },
    { key: 'codeOfConductAccepted', label: 'Code of conduct accepted' },
  ];

  const mentorChecklistItems: Array<{
    key: keyof ApplicationReviewerChecklist;
    label: string;
  }> = [
    {
      key: 'eligibilityCriteriaMet',
      label: 'Eligibility criteria met (senior student / postgrad / alumni / industry)',
    },
    { key: 'linkedInOrReferenceChecked', label: 'LinkedIn or reference checked' },
    { key: 'introCallDone', label: 'Intro call done (for alumni and industry)' },
    { key: 'codeOfConductAccepted', label: 'Code of conduct accepted' },
  ];

  const activeChecklistItems =
    application.role === 'mentee' ? menteeChecklistItems : mentorChecklistItems;

  const handleToggleChecklist = async (key: keyof ApplicationReviewerChecklist) => {
    if (!canEditCycle || saving) return;
    setSaving(true);
    setFeedback('');
    try {
      await onUpdateReview(application.id, {
        checklist: {
          ...checklist,
          [key]: !checklist[key],
        },
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCycle || saving) return;
    setSaving(true);
    setFeedback('');
    try {
      await onUpdateReview(application.id, {
        reviewerNotes: notesDraft.trim(),
      });
      setFeedback('Reviewer notes saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (nextStatus: MentorshipApplicationStatus) => {
    if (!canEditCycle || saving || nextStatus === application.status) return;
    setSaving(true);
    setFeedback('');
    try {
      await onUpdateReview(application.id, {
        status: nextStatus,
        statusNote: statusNote.trim() || undefined,
      });
      setStatusNote('');
      setFeedback(`Status updated to ${nextStatus}.`);
      if (nextStatus === 'Rejected' || nextStatus === 'Waitlisted') {
        const draft = buildDecisionEmailDraft({
          applicantName: application.fullName,
          role: application.role,
          decision: nextStatus,
          cycle: application.cycle,
          senderName: reviewerName,
        });
        setEmailSubject(draft.subject);
        setEmailBody(draft.body);
      }
    } finally {
      setSaving(false);
    }
  };

  const safeLinkedIn =
    canViewPersonalDetails &&
    visibleApp.linkedInUrl &&
    isValidHttpUrl(visibleApp.linkedInUrl)
      ? visibleApp.linkedInUrl
      : '';

  const ageDays = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(application.submittedAt).getTime()) / (1000 * 60 * 60 * 24)
    )
  );
  const isWaitingOver7Days =
    ageDays > 7 &&
    (application.status === 'Applied' ||
      application.status === 'Under review' ||
      application.status === 'Interview needed');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171315]/25 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="application-drawer-title"
    >
      <div className="flex-1" onClick={onClose} />
      <aside className="flex h-full w-full max-w-2xl flex-col border-l border-[#EFE2E8] bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="application-drawer-title"
                className="font-display text-lg font-semibold text-[#171315]"
              >
                {visibleApp.fullName}
              </h2>
              <span className="rounded-md bg-[#FAF6F8] border border-[#EAD9E0] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                {visibleApp.role}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  APP_STATUS_STYLE[application.status]
                }`}
              >
                {application.status}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#665B60]">
              <span>Cycle {application.cycle}</span>
              <span aria-hidden="true">·</span>
              <span>Submitted {formatDateTimeDisplay(application.submittedAt)}</span>
              {isWaitingOver7Days && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {ageDays} days without decision
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close application details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <PersonalInfoBanner compact />

          {isCycleArchived && (
            <div className="rounded-xl border border-[#E5D6DD] bg-[#FAF5F7] px-3.5 py-2.5 text-xs text-[#4F4248]">
              Archived cycle ({application.cycle}) — checklist updates, reviewer notes, status
              changes, and invites are locked.
            </div>
          )}

          {application.anonymised && (
            <div className="rounded-xl border border-[#E5D6DD] bg-[#FAF5F7] px-3.5 py-2.5 text-xs text-[#4F4248]">
              Applicant personal details have been anonymised under POPIA while keeping application
              counts and review outcomes intact.
            </div>
          )}

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Post-decision Action Cards */}
          {application.status === 'Approved' && linkedPerson && canEditCycle && !application.anonymised && (
            <div className="rounded-2xl border border-[#CDE6D8] bg-[#EDF7F2] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-xs font-semibold text-[#215E40]">
                    Approved for {application.cycle} mentorship
                  </p>
                  <p className="text-xs text-[#2E6F4E]">
                    Person status is <strong className="capitalize">{linkedPerson.status}</strong>{' '}
                    and eligible for pairing.
                  </p>
                </div>
                {isPortalRegistered ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-[#215E40] border border-[#CDE6D8]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Portal active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onInviteApprovedPerson(linkedPerson)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isInvited ? 'Resend portal invite' : 'Send portal invite'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {(application.status === 'Rejected' || application.status === 'Waitlisted') &&
            canManage && (
              <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
                    <Mail className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
                    <span>
                      {application.status === 'Waitlisted'
                        ? 'Waitlist notification email (editable)'
                        : 'Decision email template (editable)'}
                    </span>
                  </div>
                  {canViewPersonalDetails && visibleApp.email && (
                    <a
                      href={buildMailtoUrl(visibleApp.email, emailSubject, emailBody)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in email app</span>
                    </a>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="decision-email-subject"
                    className="mb-1 block text-[11px] font-medium text-[#665B60]"
                  >
                    Subject
                  </label>
                  <input
                    id="decision-email-subject"
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="decision-email-body"
                    className="mb-1 block text-[11px] font-medium text-[#665B60]"
                  >
                    Message
                  </label>
                  <textarea
                    id="decision-email-body"
                    rows={6}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:outline-none"
                  />
                </div>
              </div>
            )}

          {/* Applicant Answers */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#85787E]">
              Application answers
            </h3>

            {!canViewPersonalDetails && (
              <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-3.5 py-2.5 text-xs text-[#665B60]">
                Contact details, student numbers, LinkedIn links, personal statements, and reviewer
                notes are restricted to Chairperson and Mentorship Lead.
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 text-xs">
              <div>
                <p className="text-[11px] text-[#85787E]">Discipline / programme</p>
                <p className="mt-0.5 font-medium text-[#171315]">
                  {visibleApp.fieldDiscipline || '—'}
                </p>
              </div>

              {visibleApp.role === 'mentee' ? (
                <>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Year of study</p>
                    <p className="mt-0.5 font-medium text-[#171315]">
                      {visibleApp.yearOfStudy || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Student number</p>
                    <p className="mt-0.5 font-mono font-medium text-[#171315]">
                      {canViewPersonalDetails ? visibleApp.studentNumber || '—' : 'Restricted'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Preferred contact</p>
                    <p className="mt-0.5 font-medium text-[#171315]">
                      {visibleApp.preferredContactMethod || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Comfortable with any gender mentor</p>
                    <p className="mt-0.5 font-medium text-[#171315]">
                      {visibleApp.comfortableAnyGender === undefined
                        ? '—'
                        : visibleApp.comfortableAnyGender
                          ? 'Yes'
                          : 'No'}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Mentor type</p>
                    <p className="mt-0.5 font-medium capitalize text-[#171315]">
                      {visibleApp.mentorType || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Current year / employer & title</p>
                    <p className="mt-0.5 font-medium text-[#171315]">
                      {visibleApp.currentYearOrEmployerTitle || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Years of experience</p>
                    <p className="mt-0.5 font-mono font-medium text-[#171315]">
                      {visibleApp.yearsOfExperience !== undefined
                        ? `${visibleApp.yearsOfExperience} yrs`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">LinkedIn profile</p>
                    {safeLinkedIn ? (
                      <a
                        href={safeLinkedIn}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#B83268] hover:underline"
                      >
                        <span className="truncate max-w-[180px]">{safeLinkedIn}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <p className="mt-0.5 font-medium text-[#171315]">
                        {canViewPersonalDetails ? visibleApp.linkedInUrl || '—' : 'Restricted'}
                      </p>
                    )}
                  </div>
                </>
              )}

              <div>
                <p className="text-[11px] text-[#85787E]">Availability</p>
                <p className="mt-0.5 font-medium text-[#171315]">
                  {visibleApp.availability || '—'}
                </p>
              </div>

              {(canViewPersonalDetails || (canMaskPersonalDetails && !application.anonymised)) && (
                <>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Email</p>
                    {canViewPersonalDetails || isContactRevealed ? (
                      <p className="mt-0.5 font-medium text-[#171315] break-all">
                        {application.email}
                      </p>
                    ) : (
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[#473E42]">
                          {maskEmail(application.email)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRevealContact?.(application)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Reveal
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-[#85787E]">Phone / WhatsApp</p>
                    <p className="mt-0.5 font-medium text-[#171315]">
                      {canViewPersonalDetails || isContactRevealed
                        ? application.phone || '—'
                        : application.phone
                          ? maskPhone(application.phone)
                          : '—'}
                    </p>
                  </div>
                </>
              )}
            </div>

            {visibleApp.role === 'mentor' && visibleApp.helpAreas && visibleApp.helpAreas.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#473E42]">Areas they can help with</p>
                <div className="flex flex-wrap gap-1.5">
                  {visibleApp.helpAreas.map((area) => (
                    <span
                      key={area}
                      className="rounded-lg border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1 text-xs text-[#383034]"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {visibleApp.interests.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#473E42]">Interests & topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {visibleApp.interests.map((interest) => (
                    <span
                      key={interest}
                      className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-xs text-[#473E42]"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {canViewPersonalDetails && (
              <div className="rounded-2xl border border-[#EFE2E8] bg-white p-4 space-y-1.5 text-xs">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#85787E]">
                  {visibleApp.role === 'mentee'
                    ? 'What they want from a mentor'
                    : 'Why they want to mentor'}
                </p>
                <p className="leading-relaxed text-[#383034] whitespace-pre-wrap">
                  {(visibleApp.role === 'mentee' ? visibleApp.goals : visibleApp.whyMentor) || '—'}
                </p>
              </div>
            )}

            {/* Code of Conduct & Consent Record */}
            <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#171315]">
                <ShieldCheck className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
                <span>Code of Conduct & Storage Consent</span>
              </div>
              <p className="text-[#473E42]">
                Agreed to <strong>{application.codeOfConductVersion || 'v1.0'}</strong> on{' '}
                {formatDateTimeDisplay(application.codeOfConductAcceptedAt)}
              </p>
              <p className="text-[#665B60]">
                Data storage consent accepted on{' '}
                {formatDateTimeDisplay(application.detailsStorageConsentAt)}
              </p>
            </div>
          </section>

          {/* Reviewer Checklist */}
          <section className="space-y-3 border-t border-[#F3E6EC] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#85787E]">
                Reviewer checklist
              </h3>
              {application.lastReviewedByName && (
                <span className="text-[11px] text-[#73666B]">
                  Last reviewed by <strong className="text-[#171315]">{application.lastReviewedByName}</strong>{' '}
                  {application.lastReviewedAt
                    ? `· ${formatDateTimeDisplay(application.lastReviewedAt)}`
                    : ''}
                </span>
              )}
            </div>

            <div className="divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8]">
              {activeChecklistItems.map((item) => {
                const checked = Boolean(checklist[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 px-4 py-3 text-xs ${
                      canEditCycle ? 'cursor-pointer hover:bg-white' : 'cursor-default opacity-85'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canEditCycle || saving}
                      onChange={() => void handleToggleChecklist(item.key)}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <span className={checked ? 'font-medium text-[#171315]' : 'text-[#473E42]'}>
                      {item.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Reviewer Notes */}
          {canViewPersonalDetails && (
            <section className="space-y-2.5 border-t border-[#F3E6EC] pt-5">
              <label
                htmlFor="app-reviewer-notes"
                className="block text-xs font-semibold uppercase tracking-wider text-[#85787E]"
              >
                Reviewer notes
              </label>
              <form onSubmit={handleSaveNotes} className="space-y-2.5">
                <textarea
                  id="app-reviewer-notes"
                  rows={3}
                  disabled={!canEditCycle}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Verification checks, interview impressions, matching considerations..."
                  className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none disabled:opacity-75"
                />
                {canEditCycle && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] disabled:opacity-60 cursor-pointer"
                    >
                      Save notes
                    </button>
                  </div>
                )}
              </form>
            </section>
          )}

          {/* Decision & Status Actions */}
          {canEditCycle && (
            <section className="space-y-3 border-t border-[#F3E6EC] pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#85787E]">
                Update application status
              </h3>

              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional note to log with status change..."
                className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {APPLICATION_STATUSES.map((statusOption) => {
                  const isCurrent = application.status === statusOption;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      disabled={saving || isCurrent}
                      onClick={() => void handleStatusChange(statusOption)}
                      className={`min-h-[38px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default ${
                        isCurrent
                          ? 'border-[#B83268] bg-[#B83268] text-white'
                          : 'border-[#EAD9E0] bg-white text-[#383034] hover:border-[#B83268] hover:text-[#9E2556]'
                      }`}
                    >
                      {statusOption}
                    </button>
                  );
                })}
              </div>

              {application.status !== 'Approved' && (
                <p className="flex items-center gap-1.5 text-[11px] text-[#73666B]">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                  <span>
                    Only <strong>Approved</strong> applicants can be matched into pairings.
                    Approving moves this person to unmatched/active.
                  </span>
                </p>
              )}
            </section>
          )}

          {/* Status History Timeline */}
          <section className="space-y-3 border-t border-[#F3E6EC] pt-5 pb-4">
            <div className="flex items-center gap-2">
              <History className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#85787E]">
                Status history ({application.statusHistory.length})
              </h3>
            </div>

            <div className="space-y-2.5">
              {[...application.statusHistory].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#171315]">
                      {entry.fromStatus
                        ? `${entry.fromStatus} → ${entry.toStatus}`
                        : entry.toStatus}
                    </span>
                    <span className="font-mono text-[11px] text-[#73666B]">
                      {formatDateTimeDisplay(entry.changedAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#665B60]">
                    By {entry.changedByName}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
