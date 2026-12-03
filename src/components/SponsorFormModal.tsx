import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import { AuthUser } from '../types/auth';
import {
  PAYMENT_STAGES,
  PaymentStage,
  SPONSORSHIP_TIERS,
  SPONSOR_STATUSES,
  SecondaryContact,
  Sponsor,
  SponsorInput,
  SponsorStatus,
  SponsorshipTier,
} from '../types/sponsor';
import { addMonthsIso, generateId, getTodayIsoDate, isValidHttpUrl } from '../utils/formatters';

interface SponsorFormModalProps {
  open: boolean;
  initialSponsor: Sponsor | null;
  existingSponsors: Sponsor[];
  existingEvents: string[];
  committeeMembers: AuthUser[];
  currentUser: AuthUser;
  onSave: (data: SponsorInput) => Promise<void>;
  onOpenExistingSponsor: (sponsor: Sponsor) => void;
  onClose: () => void;
}

interface FormState {
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  additionalContacts: SecondaryContact[];
  status: SponsorStatus;
  dateFirstContacted: string;
  dateLastContacted: string;
  nextFollowUpDate: string;
  confirmationDate: string;
  renewalDate: string;
  amountRequested: string;
  amountConfirmed: string;
  eventPurpose: string;
  sponsorshipTier: SponsorshipTier;
  paymentStage: PaymentStage;
  deliverables: string;
  documentUrl: string;
  assignedToName: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  additionalContacts: [],
  status: 'Not contacted',
  dateFirstContacted: '',
  dateLastContacted: '',
  nextFollowUpDate: '',
  confirmationDate: '',
  renewalDate: '',
  amountRequested: '',
  amountConfirmed: '',
  eventPurpose: '',
  sponsorshipTier: 'None',
  paymentStage: 'Not applicable',
  deliverables: '',
  documentUrl: '',
  assignedToName: '',
  notes: '',
};

export function SponsorFormModal({
  open,
  initialSponsor,
  existingSponsors,
  existingEvents,
  committeeMembers,
  currentUser,
  onSave,
  onOpenExistingSponsor,
  onClose,
}: SponsorFormModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitError, setSubmitError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const memberNames = useMemo(() => {
    const names = new Set<string>();
    names.add(currentUser.displayName);
    committeeMembers.forEach((m) => {
      if (m.displayName.trim()) names.add(m.displayName.trim());
    });
    existingSponsors.forEach((s) => {
      if (s.assignedToName?.trim()) names.add(s.assignedToName.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [committeeMembers, currentUser.displayName, existingSponsors]);

  useEffect(() => {
    if (!open) return;
    if (initialSponsor) {
      setForm({
        companyName: initialSponsor.companyName,
        contactPerson: initialSponsor.contactPerson,
        email: initialSponsor.email,
        phone: initialSponsor.phone,
        additionalContacts: initialSponsor.additionalContacts ?? [],
        status: initialSponsor.status,
        dateFirstContacted: initialSponsor.dateFirstContacted,
        dateLastContacted: initialSponsor.dateLastContacted,
        nextFollowUpDate: initialSponsor.nextFollowUpDate,
        confirmationDate: initialSponsor.confirmationDate ?? '',
        renewalDate: initialSponsor.renewalDate ?? '',
        amountRequested:
          initialSponsor.amountRequested > 0 ? String(initialSponsor.amountRequested) : '',
        amountConfirmed:
          initialSponsor.amountConfirmed > 0 ? String(initialSponsor.amountConfirmed) : '',
        eventPurpose: initialSponsor.eventPurpose,
        sponsorshipTier: initialSponsor.sponsorshipTier ?? 'None',
        paymentStage: initialSponsor.paymentStage ?? 'Not applicable',
        deliverables: initialSponsor.deliverables ?? '',
        documentUrl: initialSponsor.documentUrl ?? '',
        assignedToName: initialSponsor.assignedToName ?? '',
        notes: initialSponsor.notes,
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        assignedToName: currentUser.displayName,
      });
    }
    setErrors({});
    setSubmitError('');
  }, [open, initialSponsor, currentUser.displayName]);

  const duplicateMatch = useMemo(() => {
    const query = form.companyName.trim().toLowerCase();
    if (query.length < 2) return null;
    return (
      existingSponsors.find(
        (s) =>
          s.id !== initialSponsor?.id &&
          s.companyName.trim().toLowerCase() === query
      ) ?? null
    );
  }, [existingSponsors, form.companyName, initialSponsor?.id]);

  if (!open) return null;

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleAddSecondaryContact = () => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: [
        ...prev.additionalContacts,
        { id: generateId('ct'), name: '', role: '', email: '', phone: '' },
      ],
    }));
  };

  const handleUpdateSecondaryContact = (
    id: string,
    field: keyof Omit<SecondaryContact, 'id'>,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.map((c) =>
        c.id === id ? { ...c, [field]: value } : c
      ),
    }));
  };

  const handleRemoveSecondaryContact = (id: string) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.filter((c) => c.id !== id),
    }));
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof FormState, string>> = {};

    if (!form.companyName.trim()) {
      nextErrors.companyName = 'Company name is required.';
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (form.documentUrl.trim() && !isValidHttpUrl(form.documentUrl)) {
      nextErrors.documentUrl = 'Link must start with https:// or http://.';
    }

    if (form.amountRequested.trim()) {
      const val = Number(form.amountRequested);
      if (!Number.isFinite(val) || val < 0) {
        nextErrors.amountRequested = 'Amount must be 0 or higher.';
      }
    }

    if (form.amountConfirmed.trim()) {
      const val = Number(form.amountConfirmed);
      if (!Number.isFinite(val) || val < 0) {
        nextErrors.amountConfirmed = 'Amount must be 0 or higher.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    setSubmitError('');

    try {
      const cleanAssignee = form.assignedToName.trim();
      const matchedMember = committeeMembers.find(
        (m) => m.displayName.trim().toLowerCase() === cleanAssignee.toLowerCase()
      );
      const assignedToUid = matchedMember
        ? matchedMember.uid
        : cleanAssignee.toLowerCase() === currentUser.displayName.trim().toLowerCase()
          ? currentUser.uid
          : undefined;

      const cleanedAdditionalContacts = form.additionalContacts
        .map((c) => ({
          id: c.id,
          name: c.name.trim(),
          role: c.role?.trim() || '',
          email: c.email?.trim() || '',
          phone: c.phone?.trim() || '',
        }))
        .filter((c) => c.name || c.email || c.phone);

      await onSave({
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        additionalContacts: cleanedAdditionalContacts,
        status: form.status,
        dateFirstContacted: form.dateFirstContacted,
        dateLastContacted: form.dateLastContacted,
        nextFollowUpDate: form.nextFollowUpDate,
        confirmationDate: form.confirmationDate,
        renewalDate: form.renewalDate,
        amountRequested: form.amountRequested.trim() ? Number(form.amountRequested) : 0,
        amountConfirmed: form.amountConfirmed.trim() ? Number(form.amountConfirmed) : 0,
        eventPurpose: form.eventPurpose.trim(),
        sponsorshipTier: form.sponsorshipTier,
        paymentStage: form.paymentStage,
        deliverables: form.deliverables.trim(),
        documentUrl: form.documentUrl.trim(),
        assignedToName: cleanAssignee,
        assignedToUid,
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save sponsor.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-[42px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/25 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sponsor-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="sponsor-form-title" className="font-display text-base font-semibold text-[#171315]">
              {initialSponsor ? 'Edit sponsor' : 'Add sponsor'}
            </h2>
            <p className="text-xs text-[#73666B]">
              Contacts, ownership, funding status, and follow-up schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
            aria-label="Close form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          {submitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {submitError}
            </div>
          )}

          {/* Company & Ownership */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="companyName" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Company name <span className="text-[#B83268]">*</span>
              </label>
              <input
                id="companyName"
                type="text"
                value={form.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder="e.g. Anglo American Platinum"
                className={inputClass}
                autoFocus
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-rose-700">{errors.companyName}</p>
              )}
              {duplicateMatch && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7C298] bg-[#FFF8F0] px-3.5 py-2.5 text-xs text-[#7D4B16]">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#9A6324]" aria-hidden="true" />
                    <span>
                      <strong>{duplicateMatch.companyName}</strong> already exists ({duplicateMatch.status}
                      {duplicateMatch.assignedToName ? ` · Owner: ${duplicateMatch.assignedToName}` : ''}).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenExistingSponsor(duplicateMatch)}
                    className="font-medium text-[#9E2556] hover:underline cursor-pointer shrink-0"
                  >
                    Open existing
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="status" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Outreach status
              </label>
              <select
                id="status"
                value={form.status}
                onChange={(e) => {
                  const nextStatus = e.target.value as SponsorStatus;
                  setForm((prev) => {
                    const confDate =
                      nextStatus === 'Confirmed' && !prev.confirmationDate
                        ? getTodayIsoDate()
                        : prev.confirmationDate;
                    const renDate =
                      nextStatus === 'Confirmed' && !prev.renewalDate && confDate
                        ? addMonthsIso(confDate, 12)
                        : prev.renewalDate;
                    return {
                      ...prev,
                      status: nextStatus,
                      confirmationDate: confDate,
                      renewalDate: renDate,
                    };
                  });
                }}
                className={inputClass}
              >
                {SPONSOR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assignedToName" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Committee owner
              </label>
              <input
                id="assignedToName"
                type="text"
                list="wim-member-suggestions"
                value={form.assignedToName}
                onChange={(e) => updateField('assignedToName', e.target.value)}
                placeholder="Unassigned"
                className={inputClass}
              />
              <datalist id="wim-member-suggestions">
                {memberNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Primary & Additional Contacts */}
          <div className="border-t border-[#F3E6EC] pt-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-[#73666B]">Contacts</h3>
              <button
                type="button"
                onClick={handleAddSecondaryContact}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add secondary contact
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="contactPerson" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Primary contact
                </label>
                <input
                  id="contactPerson"
                  type="text"
                  value={form.contactPerson}
                  onChange={(e) => updateField('contactPerson', e.target.value)}
                  placeholder="e.g. Thandiwe Nkosi"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="name@company.co.za"
                  className={inputClass}
                />
                {errors.email && <p className="mt-1 text-xs text-rose-700">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Phone
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+27 11 000 0000"
                  className={inputClass}
                />
              </div>
            </div>

            {form.additionalContacts.length > 0 && (
              <div className="space-y-2.5">
                {form.additionalContacts.map((contact, idx) => (
                  <div
                    key={contact.id}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]/70 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        aria-label={`Secondary contact ${idx + 1} name`}
                        value={contact.name}
                        onChange={(e) =>
                          handleUpdateSecondaryContact(contact.id, 'name', e.target.value)
                        }
                        placeholder="Full name"
                        className="w-full rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        aria-label={`Secondary contact ${idx + 1} role`}
                        value={contact.role ?? ''}
                        onChange={(e) =>
                          handleUpdateSecondaryContact(contact.id, 'role', e.target.value)
                        }
                        placeholder="Role (e.g. HR / CSI)"
                        className="w-full rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="email"
                        aria-label={`Secondary contact ${idx + 1} email`}
                        value={contact.email ?? ''}
                        onChange={(e) =>
                          handleUpdateSecondaryContact(contact.id, 'email', e.target.value)
                        }
                        placeholder="Email"
                        className="w-full rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="tel"
                        aria-label={`Secondary contact ${idx + 1} phone`}
                        value={contact.phone ?? ''}
                        onChange={(e) =>
                          handleUpdateSecondaryContact(contact.id, 'phone', e.target.value)
                        }
                        placeholder="Phone"
                        className="w-full rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveSecondaryContact(contact.id)}
                        className="rounded-lg p-1.5 text-[#85787E] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        aria-label="Remove secondary contact"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sponsorship & Fulfilment */}
          <div className="border-t border-[#F3E6EC] pt-4 space-y-4">
            <h3 className="text-xs font-medium text-[#73666B]">Sponsorship & fulfilment</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="eventPurpose" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Event or purpose
                </label>
                <input
                  id="eventPurpose"
                  type="text"
                  list="wim-event-suggestions"
                  value={form.eventPurpose}
                  onChange={(e) => updateField('eventPurpose', e.target.value)}
                  placeholder="e.g. Annual WIM Gala & Networking Dinner"
                  className={inputClass}
                />
                <datalist id="wim-event-suggestions">
                  {existingEvents.map((ev) => (
                    <option key={ev} value={ev} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="amountRequested" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Amount requested (ZAR)
                </label>
                <input
                  id="amountRequested"
                  type="number"
                  min="0"
                  step="any"
                  value={form.amountRequested}
                  onChange={(e) => updateField('amountRequested', e.target.value)}
                  placeholder="50000"
                  className={`${inputClass} font-mono tabular-nums`}
                />
                {errors.amountRequested && (
                  <p className="mt-1 text-xs text-rose-700">{errors.amountRequested}</p>
                )}
              </div>

              <div>
                <label htmlFor="amountConfirmed" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Amount confirmed (ZAR)
                </label>
                <input
                  id="amountConfirmed"
                  type="number"
                  min="0"
                  step="any"
                  value={form.amountConfirmed}
                  onChange={(e) => updateField('amountConfirmed', e.target.value)}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                />
                {errors.amountConfirmed && (
                  <p className="mt-1 text-xs text-rose-700">{errors.amountConfirmed}</p>
                )}
              </div>

              <div>
                <label htmlFor="sponsorshipTier" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Sponsorship tier
                </label>
                <select
                  id="sponsorshipTier"
                  value={form.sponsorshipTier}
                  onChange={(e) => updateField('sponsorshipTier', e.target.value as SponsorshipTier)}
                  className={inputClass}
                >
                  {SPONSORSHIP_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="paymentStage" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Payment / MOU stage
                </label>
                <select
                  id="paymentStage"
                  value={form.paymentStage}
                  onChange={(e) => updateField('paymentStage', e.target.value as PaymentStage)}
                  className={inputClass}
                >
                  {PAYMENT_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="deliverables" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Deliverables / benefits
                </label>
                <input
                  id="deliverables"
                  type="text"
                  value={form.deliverables}
                  onChange={(e) => updateField('deliverables', e.target.value)}
                  placeholder="e.g. Gala table, banner logo, speaker slot"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="documentUrl" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Proposal / MOU link
                </label>
                <input
                  id="documentUrl"
                  type="url"
                  value={form.documentUrl}
                  onChange={(e) => updateField('documentUrl', e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className={inputClass}
                />
                {errors.documentUrl && (
                  <p className="mt-1 text-xs text-rose-700">{errors.documentUrl}</p>
                )}
              </div>
            </div>
          </div>

          {/* Outreach Dates */}
          <div className="border-t border-[#F3E6EC] pt-4">
            <h3 className="mb-3 text-xs font-medium text-[#73666B]">Outreach dates</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="dateFirstContacted"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  First contacted
                </label>
                <input
                  id="dateFirstContacted"
                  type="date"
                  value={form.dateFirstContacted}
                  onChange={(e) => updateField('dateFirstContacted', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="dateLastContacted"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Last contacted
                </label>
                <input
                  id="dateLastContacted"
                  type="date"
                  value={form.dateLastContacted}
                  onChange={(e) => updateField('dateLastContacted', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="nextFollowUpDate"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Next follow-up
                </label>
                <input
                  id="nextFollowUpDate"
                  type="date"
                  value={form.nextFollowUpDate}
                  onChange={(e) => updateField('nextFollowUpDate', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="confirmationDate"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Confirmation date
                </label>
                <input
                  id="confirmationDate"
                  type="date"
                  value={form.confirmationDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      confirmationDate: val,
                      renewalDate:
                        val && (!prev.renewalDate || prev.renewalDate === addMonthsIso(prev.confirmationDate, 12))
                          ? addMonthsIso(val, 12)
                          : prev.renewalDate,
                    }));
                  }}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="renewalDate"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Renewal date (defaults to +12 months)
                </label>
                <input
                  id="renewalDate"
                  type="date"
                  value={form.renewalDate}
                  onChange={(e) => updateField('renewalDate', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="notes" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Notes
            </label>
            <textarea
              id="notes"
              rows={3}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="CSI deadlines, alumni connection, or follow-up context..."
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3E6EC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : initialSponsor ? 'Save changes' : 'Add sponsor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
