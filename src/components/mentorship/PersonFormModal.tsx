import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  MENTORSHIP_ROLES,
  MentorshipPerson,
  MentorshipPersonInput,
  MentorshipPersonStatus,
  MentorshipRole,
  PERSON_STATUSES,
} from '../../types/mentorship';
import { parseInterestsInput } from '../../utils/mentorship';

interface PersonFormModalProps {
  open: boolean;
  initialPerson: MentorshipPerson | null;
  activeCycle: string;
  cycles: string[];
  onSave: (input: MentorshipPersonInput) => Promise<void>;
  onClose: () => void;
}

export function PersonFormModal({
  open,
  initialPerson,
  activeCycle,
  cycles,
  onSave,
  onClose,
}: PersonFormModalProps) {
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<MentorshipRole>('mentee');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [fieldDiscipline, setFieldDiscipline] = useState('');
  const [interestsRaw, setInterestsRaw] = useState('');
  const [availability, setAvailability] = useState('');
  const [goals, setGoals] = useState('');
  const [status, setStatus] = useState<MentorshipPersonStatus>('unmatched');
  const [cycle, setCycle] = useState(activeCycle);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialPerson) {
      setFullName(initialPerson.fullName);
      setRole(initialPerson.role);
      setEmail(initialPerson.email);
      setPhone(initialPerson.phone ?? '');
      setYearOfStudy(initialPerson.yearOfStudy);
      setFieldDiscipline(initialPerson.fieldDiscipline);
      setInterestsRaw(initialPerson.interests.join(', '));
      setAvailability(initialPerson.availability);
      setGoals(initialPerson.goals);
      setStatus(initialPerson.status);
      setCycle(initialPerson.cycle || activeCycle);
      setNotes(initialPerson.notes);
    } else {
      setFullName('');
      setRole('mentee');
      setEmail('');
      setPhone('');
      setYearOfStudy('');
      setFieldDiscipline('');
      setInterestsRaw('');
      setAvailability('');
      setGoals('');
      setStatus('unmatched');
      setCycle(activeCycle);
      setNotes('');
    }
    setError('');
  }, [open, initialPerson, activeCycle]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }

    setSaving(true);
    try {
      const derivedApproval =
        status === 'applied'
          ? initialPerson?.approvalStatus && initialPerson.approvalStatus !== 'Approved' && initialPerson.approvalStatus !== 'Rejected'
            ? initialPerson.approvalStatus
            : 'Applied'
          : status === 'withdrawn'
            ? 'Rejected'
            : 'Approved';

      await onSave({
        fullName: fullName.trim(),
        role,
        email: email.trim(),
        phone: phone.trim(),
        yearOfStudy: yearOfStudy.trim(),
        fieldDiscipline: fieldDiscipline.trim(),
        interests: parseInterestsInput(interestsRaw),
        availability: availability.trim(),
        goals: goals.trim(),
        status,
        approvalStatus: derivedApproval,
        cycle,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save person.');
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
      aria-labelledby="person-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="person-form-title" className="font-display text-base font-semibold text-[#171315]">
              {initialPerson ? 'Edit participant' : 'Add mentor or mentee'}
            </h2>
            <p className="text-xs text-[#73666B]">
              Personal contact details remain visible only to Chairperson and Mentorship Lead.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close participant form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="person-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Full name *
              </label>
              <input
                id="person-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Buhle Ngcobo"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="person-role" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Role *
              </label>
              <select
                id="person-role"
                value={role}
                onChange={(e) => setRole(e.target.value as MentorshipRole)}
                className={`${inputClass} capitalize`}
              >
                {MENTORSHIP_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="person-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Email *
              </label>
              <input
                id="person-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.invalid"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="person-phone" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Phone (optional)
              </label>
              <input
                id="person-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 00 000 0000"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="person-year" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Year of study / career stage
              </label>
              <input
                id="person-year"
                type="text"
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                placeholder="e.g. 3rd Year or Industry · 5 yrs"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="person-field" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Field / discipline
              </label>
              <input
                id="person-field"
                type="text"
                value={fieldDiscipline}
                onChange={(e) => setFieldDiscipline(e.target.value)}
                placeholder="e.g. Mining Engineering, Metallurgy, Geology"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="person-status" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Status
              </label>
              <select
                id="person-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MentorshipPersonStatus)}
                className={`${inputClass} capitalize`}
              >
                {PERSON_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="person-cycle" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Programme cycle
              </label>
              <select
                id="person-cycle"
                value={cycle}
                onChange={(e) => setCycle(e.target.value)}
                className={`${inputClass} font-mono`}
              >
                {Array.from(new Set([activeCycle, ...cycles])).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="person-interests" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Interests (comma-separated)
            </label>
            <input
              id="person-interests"
              type="text"
              value={interestsRaw}
              onChange={(e) => setInterestsRaw(e.target.value)}
              placeholder="Mine planning, ESG & sustainability, Leadership"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="person-availability" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Availability
            </label>
            <input
              id="person-availability"
              type="text"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Weekday evenings, Bi-weekly mornings"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="person-goals" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Goals
            </label>
            <textarea
              id="person-goals"
              rows={2}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="Mentorship goals and expectations..."
              className={`${inputClass} min-h-[70px]`}
            />
          </div>

          <div>
            <label htmlFor="person-notes" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Private committee notes
            </label>
            <textarea
              id="person-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal matching notes..."
              className={`${inputClass} min-h-[70px]`}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#F3E6EC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : initialPerson ? 'Save changes' : 'Add person'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
