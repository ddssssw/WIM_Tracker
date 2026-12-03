import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ExternalLink,
  Eye,
  FileBarChart2,
  Mail,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SponsorDocument } from '../types/document';
import { ReportStatus } from '../types/report';
import { AuthUser } from '../types/auth';
import {
  CONTACT_CHANNELS,
  ContactChannel,
  ContactLogEntry,
  SPONSOR_STATUSES,
  Sponsor,
  SponsorInput,
  SponsorStatus,
} from '../types/sponsor';
import {
  formatDisplayDate,
  formatZar,
  getFollowUpUrgency,
  getTodayIsoDate,
} from '../utils/formatters';
import {
  EMAIL_TEMPLATE_OPTIONS,
  EmailTemplateKey,
  buildSponsorMailtoUrl,
  downloadFollowUpIcs,
} from '../utils/outreach';
import { RolePermissions } from '../utils/permissions';
import { maskEmail, maskPhone } from '../utils/privacy';
import { PersonalInfoBanner } from './privacy/PersonalInfoBanner';
import { SponsorDocumentsSection } from './documents/SponsorDocumentsSection';
import { StatusBadge } from './StatusBadge';

interface ContactLogDrawerProps {
  sponsor: Sponsor | null;
  currentUser: AuthUser;
  permissions: RolePermissions;
  onClose: () => void;
  onAddLog: (
    sponsorId: string,
    entry: { date: string; note: string; channel: ContactChannel },
    extraUpdates?: Partial<SponsorInput>
  ) => Promise<void>;
  onUpdateLog: (
    sponsorId: string,
    logId: string,
    updates: { date: string; note: string; channel: ContactChannel }
  ) => Promise<void>;
  onDeleteLog: (sponsorId: string, logId: string) => Promise<void>;
  onEditSponsor: (sponsor: Sponsor) => void;
  revealedSponsorIds?: Set<string>;
  onRevealSponsorContact?: (sponsor: Sponsor) => void;
  documents?: SponsorDocument[];
  reportStatus?: ReportStatus;
  onGenerateReport?: (sponsor: Sponsor) => void;
  onOpenDocumentUpload?: (sponsor: Sponsor) => void;
  onOpenDocumentReupload?: (doc: SponsorDocument) => void;
  onPreviewDocument?: (doc: SponsorDocument) => void;
  onDocumentDeleted?: (doc: SponsorDocument) => void;
}

const QUICK_NOTES = [
  'Emailed proposal',
  'Called, no answer',
  'Left voicemail',
  'Sent follow-up email',
  'Had meeting / call',
];

export function ContactLogDrawer({
  sponsor,
  currentUser,
  permissions,
  onClose,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
  onEditSponsor,
  revealedSponsorIds,
  onRevealSponsorContact,
  documents = [],
  reportStatus = 'Not started',
  onGenerateReport,
  onOpenDocumentUpload,
  onOpenDocumentReupload,
  onPreviewDocument,
  onDocumentDeleted,
}: ContactLogDrawerProps) {
  const [logDate, setLogDate] = useState(getTodayIsoDate());
  const [logChannel, setLogChannel] = useState<ContactChannel>('Email');
  const [logNote, setLogNote] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [nextStatus, setNextStatus] = useState<SponsorStatus>('Not contacted');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline log editing state
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editChannel, setEditChannel] = useState<ContactChannel>('Email');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Email template chooser
  const [emailTemplate, setEmailTemplate] = useState<EmailTemplateKey>('follow_up');

  useEffect(() => {
    if (!sponsor) return;
    setLogDate(getTodayIsoDate());
    setLogChannel('Email');
    setLogNote('');
    setNextFollowUp(sponsor.nextFollowUpDate);
    setNextStatus(sponsor.status);
    setEditingLogId(null);
    setError('');
    setEmailTemplate(
      sponsor.status === 'Not contacted'
        ? 'initial_pitch'
        : sponsor.status === 'Confirmed'
          ? 'payment_details'
          : 'follow_up'
    );
  }, [sponsor]);

  if (!sponsor) return null;

  const urgency = getFollowUpUrgency(sponsor.nextFollowUpDate);
  const canEditThisSponsor = permissions.canEditSponsor(sponsor);
  const additionalContacts = sponsor.additionalContacts ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logNote.trim()) {
      setError('Enter a short note describing the contact.');
      return;
    }
    if (!logDate) {
      setError('Choose a date for this log entry.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const extraUpdates: Partial<SponsorInput> = {};
      if (nextFollowUp !== sponsor.nextFollowUpDate) {
        extraUpdates.nextFollowUpDate = nextFollowUp;
      }
      if (nextStatus !== sponsor.status) {
        extraUpdates.status = nextStatus;
      }

      await onAddLog(
        sponsor.id,
        { date: logDate, note: logNote.trim(), channel: logChannel },
        Object.keys(extraUpdates).length > 0 ? extraUpdates : undefined
      );
      setLogNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save contact entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEditingLog = (entry: ContactLogEntry) => {
    setEditingLogId(entry.id);
    setEditDate(entry.date);
    setEditChannel(entry.channel ?? 'Email');
    setEditNote(entry.note);
  };

  const handleSaveEditLog = async (logId: string) => {
    if (!editNote.trim() || !editDate) return;
    setSavingEdit(true);
    try {
      await onUpdateLog(sponsor.id, logId, {
        date: editDate,
        channel: editChannel,
        note: editNote.trim(),
      });
      setEditingLogId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171315]/25 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-sponsor-name"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#EFE2E8] bg-white/95 backdrop-blur-2xl shadow-[-24px_0_60px_-20px_rgba(23,19,21,0.18)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="drawer-sponsor-name"
                className="font-display text-lg font-semibold text-[#171315] truncate"
              >
                {sponsor.companyName}
              </h2>
              <StatusBadge status={sponsor.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#665B60]">
              {sponsor.eventPurpose && <span>{sponsor.eventPurpose}</span>}
              {sponsor.assignedToName && (
                <>
                  {sponsor.eventPurpose && <span aria-hidden="true">·</span>}
                  <span>Owner: {sponsor.assignedToName}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canEditThisSponsor && (
              <button
                type="button"
                onClick={() => onEditSponsor(sponsor)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
              aria-label="Close contact log"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <PersonalInfoBanner compact />

          {/* Contact, Fulfilment & Funding Summary */}
          <div className="grid grid-cols-1 gap-4 border-b border-[#F3E6EC] pb-5 sm:grid-cols-2">
            <div className="space-y-2.5 text-xs">
              {(() => {
                const isMasked =
                  permissions.canMaskPersonalDetails &&
                  !revealedSponsorIds?.has(sponsor.id);
                return (
                  <>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[#85787E]">Primary contact</p>
                        {isMasked && onRevealSponsorContact && (
                          <button
                            type="button"
                            onClick={() => onRevealSponsorContact(sponsor)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Reveal
                          </button>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#171315]">
                        {sponsor.contactPerson || 'No contact name'}
                      </p>
                      {sponsor.email &&
                        (isMasked ? (
                          <span className="block text-[#665B60]">
                            {maskEmail(sponsor.email)}
                          </span>
                        ) : (
                          <a
                            href={`mailto:${sponsor.email}`}
                            className="block text-[#B83268] hover:underline break-all"
                          >
                            {sponsor.email}
                          </a>
                        ))}
                      {sponsor.phone &&
                        (isMasked ? (
                          <span className="block font-mono text-[#665B60]">
                            {maskPhone(sponsor.phone)}
                          </span>
                        ) : (
                          <a
                            href={`tel:${sponsor.phone}`}
                            className="block font-mono text-[#473E42] hover:text-[#171315]"
                          >
                            {sponsor.phone}
                          </a>
                        ))}
                    </div>

                    {additionalContacts.length > 0 && (
                      <div className="space-y-1.5 border-t border-[#F5EAF0] pt-2">
                        <p className="text-[#85787E]">Additional contacts</p>
                        {additionalContacts.map((ct) => (
                          <div key={ct.id} className="text-xs">
                            <span className="font-medium text-[#171315]">{ct.name}</span>
                            {ct.role && <span className="text-[#73666B]"> · {ct.role}</span>}
                            {ct.email &&
                              (isMasked ? (
                                <span className="block text-[#665B60]">
                                  {maskEmail(ct.email)}
                                </span>
                              ) : (
                                <a
                                  href={`mailto:${ct.email}`}
                                  className="block text-[#B83268] hover:underline break-all"
                                >
                                  {ct.email}
                                </a>
                              ))}
                            {ct.phone && (
                              <span className="block font-mono text-[#665B60]">
                                {isMasked ? maskPhone(ct.phone) : ct.phone}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#85787E]">Requested</span>
                <span className="font-mono font-medium text-[#171315] tabular-nums">
                  {formatZar(sponsor.amountRequested)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#85787E]">Confirmed</span>
                <span className="font-mono font-semibold text-[#B83268] tabular-nums">
                  {formatZar(sponsor.amountConfirmed)}
                </span>
              </div>
              {sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#85787E]">Tier</span>
                  <span className="font-medium text-[#171315]">{sponsor.sponsorshipTier}</span>
                </div>
              )}
              {sponsor.paymentStage && sponsor.paymentStage !== 'Not applicable' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#85787E]">Payment / MOU</span>
                  <span
                    className={`font-medium ${
                      sponsor.paymentStage === 'Paid / Received'
                        ? 'text-[#215E40]'
                        : 'text-[#171315]'
                    }`}
                  >
                    {sponsor.paymentStage}
                  </span>
                </div>
              )}
              {sponsor.confirmationDate && (
                <div className="flex items-center justify-between">
                  <span className="text-[#85787E]">Confirmed date</span>
                  <span className="font-mono text-[#383034]">
                    {formatDisplayDate(sponsor.confirmationDate)}
                  </span>
                </div>
              )}
              {sponsor.renewalDate && (
                <div className="flex items-center justify-between">
                  <span className="text-[#85787E]">Renewal date</span>
                  <span className="font-mono font-medium text-[#9E2556]">
                    {formatDisplayDate(sponsor.renewalDate)}
                  </span>
                </div>
              )}
              {permissions.canViewFollowUps && (
                <div className="flex items-center justify-between border-t border-[#F5EAF0] pt-2">
                  <span className="text-[#85787E]">Follow-up</span>
                  <span
                    className={`font-mono font-medium ${
                      urgency === 'overdue'
                        ? 'text-[#B83268]'
                        : urgency === 'due_today'
                          ? 'text-[#9A6324]'
                          : 'text-[#383034]'
                    }`}
                  >
                    {formatDisplayDate(sponsor.nextFollowUpDate)}
                    {urgency === 'overdue' ? ' (Overdue)' : urgency === 'due_today' ? ' (Today)' : ''}
                  </span>
                </div>
              )}
            </div>

            {sponsor.deliverables && (
              <div className="sm:col-span-2 pt-1">
                <p className="text-xs text-[#85787E]">Deliverables</p>
                <p className="mt-1 text-xs leading-relaxed text-[#383034]">
                  {sponsor.deliverables}
                </p>
              </div>
            )}

            {sponsor.documentUrl && (
              <div className="sm:col-span-2">
                <a
                  href={sponsor.documentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B83268] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open proposal / MOU link
                </a>
              </div>
            )}

            {sponsor.notes && (
              <div className="sm:col-span-2 pt-1">
                <p className="text-xs text-[#85787E]">Notes</p>
                <p className="mt-1 text-xs leading-relaxed text-[#383034]">{sponsor.notes}</p>
              </div>
            )}

            {/* Quick Outreach Helpers (Admin only) */}
            {permissions.canLogContact && (
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#F5EAF0] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Email template"
                    value={emailTemplate}
                    onChange={(e) => setEmailTemplate(e.target.value as EmailTemplateKey)}
                    className="rounded-lg border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1.5 text-xs text-[#383034] focus:border-[#B83268] focus:outline-none"
                  >
                    {EMAIL_TEMPLATE_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <a
                    href={buildSponsorMailtoUrl(sponsor, emailTemplate, currentUser.displayName)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Draft email
                  </a>
                </div>

                {sponsor.nextFollowUpDate && (
                  <button
                    type="button"
                    onClick={() => downloadFollowUpIcs(sponsor)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add to calendar
                  </button>
                )}
              </div>
            )}

            {/* Sponsor Impact Report CTA */}
            {permissions.canViewSponsorReports && onGenerateReport && (
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]/80 px-3.5 py-2.5">
                <div className="text-xs">
                  <span className="font-semibold text-[#171315]">Sponsor impact report</span>
                  <span className="ml-2 rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#9E2556]">
                    {reportStatus}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onGenerateReport(sponsor)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#B83268] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
                >
                  <FileBarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Generate impact report</span>
                </button>
              </div>
            )}
          </div>

          {/* Documents Section (Role-scoped, respects existing link above) */}
          {permissions.canViewDocuments &&
            onOpenDocumentUpload &&
            onOpenDocumentReupload &&
            onPreviewDocument &&
            onDocumentDeleted && (
              <SponsorDocumentsSection
                sponsor={sponsor}
                documents={documents}
                currentUser={currentUser}
                permissions={permissions}
                onOpenUpload={onOpenDocumentUpload}
                onOpenReupload={onOpenDocumentReupload}
                onPreviewDocument={onPreviewDocument}
                onDeleted={onDocumentDeleted}
              />
            )}

          {/* Add Contact Entry Form (Admin only) */}
          {permissions.canLogContact && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8]/80 p-4 space-y-4"
            >
              <h3 className="font-display text-xs font-semibold text-[#171315]">
                Log outreach activity
              </h3>

              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {QUICK_NOTES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLogNote(preset)}
                    className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-xs text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="logNote" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Note
                </label>
                <textarea
                  id="logNote"
                  rows={2}
                  value={logNote}
                  onChange={(e) => {
                    setLogNote(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder='e.g. "Emailed updated proposal to Thandiwe"'
                  className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="logChannel" className="mb-1 block text-xs font-medium text-[#665B60]">
                    Channel
                  </label>
                  <select
                    id="logChannel"
                    value={logChannel}
                    onChange={(e) => setLogChannel(e.target.value as ContactChannel)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                  >
                    {CONTACT_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="logDate" className="mb-1 block text-xs font-medium text-[#665B60]">
                    Date
                  </label>
                  <input
                    id="logDate"
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-2 font-mono text-xs text-[#171315] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                  />
                </div>

                <div>
                  <label htmlFor="drawerStatus" className="mb-1 block text-xs font-medium text-[#665B60]">
                    Status
                  </label>
                  <select
                    id="drawerStatus"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as SponsorStatus)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                  >
                    {SPONSOR_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawerFollowUp"
                    className="mb-1 block text-xs font-medium text-[#665B60]"
                  >
                    Next follow-up
                  </label>
                  <input
                    id="drawerFollowUp"
                    type="date"
                    value={nextFollowUp}
                    onChange={(e) => setNextFollowUp(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-2 font-mono text-xs text-[#171315] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {submitting ? 'Saving...' : 'Add log entry'}
                </button>
              </div>
            </form>
          )}

          {/* Contact History */}
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171315]">
                Contact history ({sponsor.contactLogs.length})
              </h3>
              <span className="text-[11px] text-[#85787E]">
                First: {formatDisplayDate(sponsor.dateFirstContacted)} · Last:{' '}
                {formatDisplayDate(sponsor.dateLastContacted)}
              </span>
            </div>

            {sponsor.contactLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E6CFD9] p-6 text-center">
                <p className="text-xs text-[#473E42]">No contact entries logged yet.</p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F3E6EC]">
                {sponsor.contactLogs.map((entry) => {
                  const isEditing = editingLogId === entry.id;
                  const canEditEntry = permissions.canEditLogEntry(entry);
                  const canDeleteEntry = permissions.canDeleteLogEntry(entry);

                  return (
                    <li key={entry.id} className="py-3">
                      {isEditing ? (
                        <div className="space-y-2.5 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] p-3">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171315]"
                            />
                            <select
                              value={editChannel}
                              onChange={(e) => setEditChannel(e.target.value as ContactChannel)}
                              className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315]"
                            >
                              {CONTACT_CHANNELS.map((ch) => (
                                <option key={ch} value={ch}>
                                  {ch}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315]"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingLogId(null)}
                              className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-xs text-[#473E42] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit || !editNote.trim()}
                              onClick={() => void handleSaveEditLog(entry.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#B83268] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                              <span className="font-mono font-medium text-[#B83268]">
                                {formatDisplayDate(entry.date)}
                              </span>
                              {entry.channel && (
                                <span className="rounded bg-[#FAF6F8] px-1.5 py-0.5 text-[#665B60]">
                                  {entry.channel}
                                </span>
                              )}
                              {entry.loggedByName && (
                                <span className="text-[#85787E]">by {entry.loggedByName}</span>
                              )}
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-[#171315]">
                              {entry.note}
                            </p>
                          </div>

                          {(canEditEntry || canDeleteEntry) && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              {canEditEntry && (
                                <button
                                  type="button"
                                  onClick={() => startEditingLog(entry)}
                                  className="rounded-md p-1 text-[#968B90] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
                                  aria-label="Edit log entry"
                                  title="Edit entry"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                              {canDeleteEntry && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteLog(sponsor.id, entry.id)}
                                  className="rounded-md p-1 text-[#968B90] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                  aria-label="Delete log entry"
                                  title="Delete entry"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
