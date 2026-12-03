import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  CHECKIN_CHANNELS,
  CheckInChannel,
  MentorshipCheckIn,
  MentorshipCheckInInput,
  MentorshipPairing,
  MentorshipPerson,
} from '../../types/mentorship';
import { getTodayIsoDate, shiftIsoDate } from '../../utils/formatters';
import { formatPairingLabel } from '../../utils/mentorship';

interface CheckInFormModalProps {
  open: boolean;
  initialCheckIn: MentorshipCheckIn | null;
  defaultPairingId?: string;
  pairings: MentorshipPairing[];
  people: MentorshipPerson[];
  activeCycle: string;
  currentUserName: string;
  currentUserUid: string;
  onSave: (input: MentorshipCheckInInput) => Promise<void>;
  onClose: () => void;
}

export function CheckInFormModal({
  open,
  initialCheckIn,
  defaultPairingId,
  pairings,
  people,
  activeCycle,
  currentUserName,
  currentUserUid,
  onSave,
  onClose,
}: CheckInFormModalProps) {
  const [pairingId, setPairingId] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [channel, setChannel] = useState<CheckInChannel>('WhatsApp');
  const [note, setNote] = useState('');
  const [issueFlagged, setIssueFlagged] = useState(false);
  const [nextCheckInDate, setNextCheckInDate] = useState(shiftIsoDate(getTodayIsoDate(), 30));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const peopleById = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people]
  );

  const cyclePairings = useMemo(
    () => pairings.filter((p) => p.cycle === activeCycle),
    [pairings, activeCycle]
  );

  useEffect(() => {
    if (!open) return;
    if (initialCheckIn) {
      setPairingId(initialCheckIn.pairingId);
      setDate(initialCheckIn.date);
      setChannel(initialCheckIn.channel);
      setNote(initialCheckIn.note);
      setIssueFlagged(initialCheckIn.issueFlagged);
      setNextCheckInDate(initialCheckIn.nextCheckInDate);
    } else {
      const today = getTodayIsoDate();
      setPairingId(defaultPairingId || cyclePairings[0]?.id || '');
      setDate(today);
      setChannel('WhatsApp');
      setNote('');
      setIssueFlagged(false);
      setNextCheckInDate(shiftIsoDate(today, 30));
    }
    setError('');
  }, [open, initialCheckIn, defaultPairingId, cyclePairings]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!pairingId) {
      setError('Please select a pairing.');
      return;
    }
    if (!date) {
      setError('Check-in date is required.');
      return;
    }
    if (!note.trim()) {
      setError('Please enter a short check-in note.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        pairingId,
        date,
        loggedBy: initialCheckIn?.loggedBy || currentUserName,
        loggedByUid: initialCheckIn?.loggedByUid || currentUserUid,
        channel,
        note: note.trim(),
        issueFlagged,
        nextCheckInDate,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save check-in.');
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
      aria-labelledby="checkin-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="checkin-form-title" className="font-display text-base font-semibold text-[#171315]">
              {initialCheckIn ? 'Edit check-in' : 'Log mentorship check-in'}
            </h2>
            <p className="text-xs text-[#73666B]">
              Logged by {initialCheckIn?.loggedBy || currentUserName} · Cycle {activeCycle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close check-in modal"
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

          <div>
            <label htmlFor="checkin-pairing" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Pairing *
            </label>
            <select
              id="checkin-pairing"
              value={pairingId}
              onChange={(e) => setPairingId(e.target.value)}
              className={inputClass}
            >
              <option value="">Select pairing...</option>
              {cyclePairings.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPairingLabel(p, peopleById).fullLabel} ({p.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="checkin-date" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Check-in date *
              </label>
              <input
                id="checkin-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="checkin-channel" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Channel
              </label>
              <select
                id="checkin-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as CheckInChannel)}
                className={inputClass}
              >
                {CHECKIN_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="checkin-note" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Short note *
            </label>
            <textarea
              id="checkin-note"
              rows={3}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Summary of progress, topics discussed, or support needed..."
              className={`${inputClass} min-h-[84px]`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Issue flagged?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIssueFlagged(false)}
                  className={`min-h-[42px] rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    !issueFlagged
                      ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                      : 'border-[#EAD9E0] bg-[#FAF6F8] text-[#665B60]'
                  }`}
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => setIssueFlagged(true)}
                  className={`min-h-[42px] rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    issueFlagged
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : 'border-[#EAD9E0] bg-[#FAF6F8] text-[#665B60]'
                  }`}
                >
                  Yes · Flag issue
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="checkin-next" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Next check-in date
              </label>
              <input
                id="checkin-next"
                type="date"
                value={nextCheckInDate}
                onChange={(e) => setNextCheckInDate(e.target.value)}
                className={inputClass}
              />
            </div>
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
              {saving ? 'Saving...' : initialCheckIn ? 'Save changes' : 'Save check-in'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
