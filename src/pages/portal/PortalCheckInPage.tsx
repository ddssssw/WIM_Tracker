import React, { useState } from 'react';
import { AlertTriangle, CalendarPlus, CheckCircle2 } from 'lucide-react';
import {
  CHECKIN_CHANNELS,
  CheckInChannel,
  MentorshipCheckIn,
  ScopedPortalData,
} from '../../types/mentorship';
import { getTodayIsoDate, shiftIsoDate } from '../../utils/formatters';
import { downloadCheckInIcs } from '../../utils/mentorship';

interface PortalCheckInPageProps {
  data: ScopedPortalData;
  onSubmitCheckIn: (input: {
    date: string;
    channel: CheckInChannel;
    rating: 1 | 2 | 3 | 4 | 5;
    note: string;
    issueFlagged: boolean;
    nextCheckInDate: string;
  }) => Promise<MentorshipCheckIn>;
  onGoToHistory: () => void;
}

const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Needs help',
  2: 'Tough',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};

export function PortalCheckInPage({
  data,
  onSubmitCheckIn,
  onGoToHistory,
}: PortalCheckInPageProps) {
  const today = getTodayIsoDate();
  const defaultNextDate = shiftIsoDate(today, data.settings.overdueDaysThreshold || 30);

  const [date, setDate] = useState(today);
  const [channel, setChannel] = useState<CheckInChannel>('WhatsApp');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = useState('');
  const [issueFlagged, setIssueFlagged] = useState(false);
  const [nextCheckInDate, setNextCheckInDate] = useState(defaultNextDate);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedCheckIn, setSavedCheckIn] = useState<MentorshipCheckIn | null>(null);

  const { person, pairing, partners } = data;

  if (!person || !pairing) {
    return (
      <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-6 text-center space-y-2 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <h1 className="font-display text-base font-semibold text-[#171315]">
          No active pairing to check in on
        </h1>
        <p className="text-xs text-[#665B60]">
          Once you are paired with a {person?.role === 'mentor' ? 'mentee' : 'mentor'}, you can log
          your catch-ups right here.
        </p>
      </div>
    );
  }

  const mentorName =
    person.role === 'mentor'
      ? person.fullName
      : partners[0]?.fullName ?? 'Mentor';
  const menteeNames =
    person.role === 'mentor'
      ? partners.map((p) => p.fullName)
      : [person.fullName];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!note.trim()) {
      setError('Please write a short note about your check-in.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onSubmitCheckIn({
        date,
        channel,
        rating,
        note: note.trim(),
        issueFlagged,
        nextCheckInDate,
      });
      setSavedCheckIn(created);
      setNote('');
      setIssueFlagged(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  if (savedCheckIn) {
    return (
      <div className="rounded-3xl border border-[#EFE2E8] bg-white/92 p-6 sm:p-8 space-y-5 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_16px_36px_-18px_rgba(140,45,85,0.12)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EDF7F2] text-[#215E40]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-semibold text-[#171315]">
              Check-in saved
            </h1>
            <p className="text-xs leading-relaxed text-[#665B60]">
              {savedCheckIn.issueFlagged
                ? 'Your check-in has been logged and flagged for follow-up by the WIM Chairperson and Mentorship Lead.'
                : 'Thank you for checking in. Your pairing record and cadence have been updated.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {savedCheckIn.nextCheckInDate && (
            <button
              type="button"
              onClick={() =>
                downloadCheckInIcs({
                  id: savedCheckIn.id,
                  nextCheckInDate: savedCheckIn.nextCheckInDate,
                  mentorName,
                  menteeNames,
                  cycle: pairing.cycle,
                  note: savedCheckIn.note,
                })
              }
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Download next check-in reminder (.ics)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoToHistory}
            className="inline-flex min-h-[42px] items-center rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] cursor-pointer"
          >
            View check-in history
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedCheckIn(null);
              setDate(today);
              setNextCheckInDate(defaultNextDate);
            }}
            className="inline-flex min-h-[42px] items-center rounded-xl px-3 py-2 text-xs font-medium text-[#73666B] hover:text-[#171315] cursor-pointer"
          >
            Log another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-[#EFE2E8] bg-white/92 p-5 sm:p-7 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_16px_36px_-18px_rgba(140,45,85,0.12)] space-y-5"
    >
      <div>
        <h1 className="font-display text-lg font-semibold text-[#171315]">
          Log a pairing check-in
        </h1>
        <p className="mt-0.5 text-xs text-[#73666B]">
          Quick update with {partners.map((p) => p.fullName).join(', ') || 'your pairing'} ({pairing.cycle}).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="portal-checkin-date" className="mb-1.5 block text-xs font-medium text-[#473E42]">
            Date
          </label>
          <input
            id="portal-checkin-date"
            type="date"
            required
            value={date}
            onChange={(e) => {
              const nextDate = e.target.value;
              setDate(nextDate);
              if (nextDate) {
                setNextCheckInDate(
                  shiftIsoDate(nextDate, data.settings.overdueDaysThreshold || 30)
                );
              }
            }}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="portal-checkin-channel" className="mb-1.5 block text-xs font-medium text-[#473E42]">
            Channel
          </label>
          <select
            id="portal-checkin-channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as CheckInChannel)}
            className={inputClass}
          >
            {CHECKIN_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Rating 1 to 5 */}
      <div>
        <span className="mb-2 block text-xs font-medium text-[#473E42]">
          How did it go? (1 to 5)
        </span>
        <div className="grid grid-cols-5 gap-2">
          {([1, 2, 3, 4, 5] as const).map((score) => {
            const active = rating === score;
            return (
              <button
                key={score}
                type="button"
                onClick={() => setRating(score)}
                className={`flex flex-col items-center justify-center rounded-xl border py-2.5 px-1 transition-all cursor-pointer ${
                  active
                    ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556] shadow-xs'
                    : 'border-[#EAD9E0] bg-[#FAF6F8] text-[#473E42] hover:border-[#D9B8C6] hover:bg-white'
                }`}
              >
                <span className="font-mono text-sm font-semibold">{score}</span>
                <span className="mt-0.5 text-[10px] font-medium leading-tight">
                  {RATING_LABELS[score]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Note + Explicit Visibility Notice */}
      <div>
        <label htmlFor="portal-checkin-note" className="mb-1.5 block text-xs font-medium text-[#473E42]">
          Short note
        </label>
        <textarea
          id="portal-checkin-note"
          rows={3}
          required
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What did you cover, and what are your next steps?"
          className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
        />
        <p className="mt-1.5 text-[11px] leading-relaxed text-[#73666B]">
          Notes are visible to both people in your pairing and to the WIM Chairperson and
          Mentorship Lead.
        </p>
      </div>

      {/* Optional Need Help Toggle */}
      <label className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 cursor-pointer">
        <input
          type="checkbox"
          checked={issueFlagged}
          onChange={(e) => setIssueFlagged(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-amber-400 text-[#B83268] focus:ring-[#B83268]"
        />
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-950">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            <span>I need help from the committee</span>
          </span>
          <p className="text-[11px] leading-relaxed text-amber-900">
            Turn this on if you have not been able to connect, want a re-match, or need support from
            the Mentorship Lead or Chairperson.
          </p>
        </div>
      </label>

      <div>
        <label htmlFor="portal-next-date" className="mb-1.5 block text-xs font-medium text-[#473E42]">
          Next check-in date
        </label>
        <input
          id="portal-next-date"
          type="date"
          value={nextCheckInDate}
          onChange={(e) => setNextCheckInDate(e.target.value)}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] hover:bg-[#9E2556] disabled:opacity-60 transition-all cursor-pointer"
      >
        {submitting ? 'Saving check-in...' : 'Submit check-in'}
      </button>
    </form>
  );
}
