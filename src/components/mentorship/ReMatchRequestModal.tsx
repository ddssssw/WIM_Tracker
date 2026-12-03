import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, X } from 'lucide-react';
import { RE_MATCH_REASONS, ReMatchReason } from '../../types/mentorship';

interface ReMatchRequestModalProps {
  open: boolean;
  pairingId: string;
  pairingLabel: string;
  cycle: string;
  onSubmit: (input: {
    pairingId: string;
    reason: ReMatchReason;
    privateNote?: string;
  }) => Promise<void>;
  onClose: () => void;
}

const REASON_LABELS: Record<ReMatchReason, string> = {
  'schedule conflict': 'Schedule conflict (times or availability no longer match)',
  'communication issue': 'Communication issue (difficulty staying in touch)',
  'goals mismatch': 'Goals mismatch (academic or career focus differs)',
  'personal reasons': 'Personal reasons (change in personal capacity)',
  other: 'Other',
};

export function ReMatchRequestModal({
  open,
  pairingId,
  pairingLabel,
  cycle,
  onSubmit,
  onClose,
}: ReMatchRequestModalProps) {
  const [reason, setReason] = useState<ReMatchReason>('schedule conflict');
  const [privateNote, setPrivateNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('schedule conflict');
    setPrivateNote('');
    setError('');
    setSubmitting(false);
  }, [open, pairingId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        pairingId,
        reason,
        privateNote: privateNote.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit re-match request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rematch-request-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4.5">
          <div className="flex items-start gap-2.5">
            <RefreshCw className="mt-0.5 h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
            <div>
              <h2 id="rematch-request-title" className="font-display text-base font-semibold text-[#171315]">
                Request a pairing re-match
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                {pairingLabel} · Cycle {cycle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close re-match request form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5 text-xs text-[#473E42]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B83268]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-[#171315]">Confidential &amp; blame-free process</p>
              <p className="leading-relaxed text-[#665B60]">
                Sometimes schedules or goals shift. Your selected reason and optional note go{' '}
                <strong>only to the WIM Mentorship Lead and Chairperson</strong> and are never
                shown to the other person in your pairing.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="rematch-reason" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Primary reason *
            </label>
            <select
              id="rematch-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReMatchReason)}
              className="w-full min-h-[42px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-xs sm:text-sm text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
            >
              {RE_MATCH_REASONS.map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rematch-note" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Optional private note for Mentorship Lead
            </label>
            <textarea
              id="rematch-note"
              rows={3}
              value={privateNote}
              onChange={(e) => setPrivateNote(e.target.value)}
              placeholder="Share any context (e.g. preferred days/times or topics for a better fit)..."
              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs sm:text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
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
              disabled={submitting}
              className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Send re-match request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
