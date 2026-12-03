import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import {
  MentorshipApplication,
  MentorshipPairing,
  MentorshipPairingInput,
  MentorshipPerson,
  PAIRING_STATUSES,
  PairingStatus,
} from '../../types/mentorship';
import { getTodayIsoDate } from '../../utils/formatters';
import {
  getMentorActiveMenteeCounts,
  isPersonApprovedForPairing,
} from '../../utils/mentorship';

interface PairingFormModalProps {
  open: boolean;
  initialPairing: MentorshipPairing | null;
  prefillMatch?: {
    mentorId?: string;
    menteeId?: string;
    replacesPairingId?: string;
    replacesLabel?: string;
  } | null;
  people: MentorshipPerson[];
  applications: MentorshipApplication[];
  pairings: MentorshipPairing[];
  activeCycle: string;
  maxMenteesPerMentor: number;
  onSave: (input: MentorshipPairingInput) => Promise<void>;
  onClose: () => void;
}

export function PairingFormModal({
  open,
  initialPairing,
  prefillMatch,
  people,
  applications,
  pairings,
  activeCycle,
  maxMenteesPerMentor,
  onSave,
  onClose,
}: PairingFormModalProps) {
  const [mentorId, setMentorId] = useState('');
  const [menteeIds, setMenteeIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<PairingStatus>('active');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const cyclePeople = useMemo(
    () => people.filter((p) => p.cycle === (initialPairing?.cycle || activeCycle)),
    [people, initialPairing, activeCycle]
  );

  const mentors = useMemo(
    () =>
      cyclePeople
        .filter((p) => p.role === 'mentor' && isPersonApprovedForPairing(p, applications))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [cyclePeople, applications]
  );

  const mentees = useMemo(
    () =>
      cyclePeople
        .filter((p) => p.role === 'mentee' && isPersonApprovedForPairing(p, applications))
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [cyclePeople, applications]
  );

  const unapprovedCount = useMemo(
    () =>
      cyclePeople.filter(
        (p) => p.status !== 'withdrawn' && !isPersonApprovedForPairing(p, applications)
      ).length,
    [cyclePeople, applications]
  );

  const mentorCountsExcludingCurrent = useMemo(() => {
    const filtered = initialPairing
      ? pairings.filter((p) => p.id !== initialPairing.id)
      : pairings;
    return getMentorActiveMenteeCounts(filtered, initialPairing?.cycle || activeCycle);
  }, [pairings, initialPairing, activeCycle]);

  useEffect(() => {
    if (!open) return;
    if (initialPairing) {
      setMentorId(initialPairing.mentorId);
      setMenteeIds(initialPairing.menteeIds);
      setStartDate(initialPairing.startDate);
      setEndDate(initialPairing.endDate ?? '');
      setStatus(initialPairing.status);
      setNotes(initialPairing.notes ?? '');
    } else if (prefillMatch) {
      setMentorId(prefillMatch.mentorId || mentors[0]?.id || '');
      setMenteeIds(prefillMatch.menteeId ? [prefillMatch.menteeId] : []);
      setStartDate(getTodayIsoDate());
      setEndDate('');
      setStatus('active');
      setNotes(
        prefillMatch.replacesPairingId
          ? `Re-matched replacement pairing (linked to previous pairing ${prefillMatch.replacesLabel || ''}).`.trim()
          : ''
      );
    } else {
      setMentorId(mentors[0]?.id ?? '');
      setMenteeIds([]);
      setStartDate(getTodayIsoDate());
      setEndDate('');
      setStatus('active');
      setNotes('');
    }
    setError('');
  }, [open, initialPairing, prefillMatch, mentors]);

  if (!open) return null;

  const existingMentorCount = mentorId ? mentorCountsExcludingCurrent.get(mentorId) ?? 0 : 0;
  const projectedCount =
    status === 'active' ? existingMentorCount + menteeIds.length : existingMentorCount;
  const overCapacity = status === 'active' && projectedCount > maxMenteesPerMentor;

  const toggleMentee = (id: string) => {
    setMenteeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!mentorId) {
      setError('Please select a mentor.');
      return;
    }
    if (menteeIds.length === 0) {
      setError('Please select at least one mentee.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        mentorId,
        menteeIds,
        startDate,
        endDate: status === 'ended' ? endDate || getTodayIsoDate() : endDate,
        status,
        replacesPairingId: initialPairing?.replacesPairingId ?? prefillMatch?.replacesPairingId,
        replacedByPairingId: initialPairing?.replacedByPairingId,
        outcome: initialPairing?.outcome,
        cycle: initialPairing?.cycle || activeCycle,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save pairing.');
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
      aria-labelledby="pairing-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="pairing-form-title" className="font-display text-base font-semibold text-[#171315]">
              {initialPairing ? 'Edit mentorship pairing' : 'Create mentorship pairing'}
            </h2>
            <p className="text-xs text-[#73666B]">
              Cycle {initialPairing?.cycle || activeCycle} · One mentor can support multiple mentees.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close pairing form"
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

          {prefillMatch?.replacesPairingId && (
            <div className="rounded-xl border border-[#E5B8CB] bg-[#FDF0F5] px-4 py-2.5 text-xs text-[#9E2556]">
              <strong>Linked re-match:</strong> This new pairing replaces{' '}
              <strong>{prefillMatch.replacesLabel || 'the previous pairing'}</strong>, marks it
              ended (&ldquo;re-matched&rdquo;), and keeps its check-in history linked.
            </div>
          )}

          {unapprovedCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-4 py-2.5 text-xs text-[#473E42]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B83268]" aria-hidden="true" />
              <span>
                Only <strong>Approved</strong> applicants appear below. {unapprovedCount}{' '}
                participant{unapprovedCount === 1 ? '' : 's'} in {initialPairing?.cycle || activeCycle}{' '}
                must be approved on the Applications page before pairing.
              </span>
            </div>
          )}

          {overCapacity && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">Mentor over capacity warning</p>
                <p className="mt-0.5">
                  This mentor will have <strong>{projectedCount}</strong> active mentees, exceeding
                  the configured limit of <strong>{maxMenteesPerMentor}</strong> mentees per mentor.
                  You can still save if intentional.
                </p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="pairing-mentor" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Mentor *
            </label>
            <select
              id="pairing-mentor"
              value={mentorId}
              onChange={(e) => setMentorId(e.target.value)}
              className={inputClass}
            >
              <option value="">Select a mentor...</option>
              {mentors.map((m) => {
                const count = mentorCountsExcludingCurrent.get(m.id) ?? 0;
                return (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.fieldDiscipline || 'General'} · {count}/{maxMenteesPerMentor}{' '}
                    active)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#473E42]">
                Mentees * ({menteeIds.length} selected)
              </span>
              <span className="text-[11px] text-[#85787E]">
                Max recommended per mentor: {maxMenteesPerMentor}
              </span>
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-[#F3E6EC] rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]">
              {mentees.length === 0 ? (
                <p className="p-4 text-xs text-[#73666B]">
                  No mentees found in {initialPairing?.cycle || activeCycle}.
                </p>
              ) : (
                mentees.map((mentee) => {
                  const checked = menteeIds.includes(mentee.id);
                  return (
                    <label
                      key={mentee.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                        checked ? 'bg-[#FDF0F5]' : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMentee(mentee.id)}
                          className="accent-[#B83268]"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-[#171315] truncate">{mentee.fullName}</p>
                          <p className="text-[11px] text-[#73666B] truncate">
                            {mentee.fieldDiscipline || 'Field unspecified'} ·{' '}
                            {mentee.yearOfStudy || 'Year unspecified'}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] capitalize text-[#665B60] border border-[#EFE2E8] shrink-0">
                        {mentee.status}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="pairing-start" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Start date *
              </label>
              <input
                id="pairing-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="pairing-end" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                End date (optional)
              </label>
              <input
                id="pairing-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="pairing-status" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Status
              </label>
              <select
                id="pairing-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PairingStatus)}
                className={`${inputClass} capitalize`}
              >
                {PAIRING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pairing-notes" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Notes
            </label>
            <textarea
              id="pairing-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Pairing cadence, expectations, or handover notes..."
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
              {saving ? 'Saving...' : initialPairing ? 'Save pairing' : 'Create pairing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
