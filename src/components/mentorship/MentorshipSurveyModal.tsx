import React, { useEffect, useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { MentorshipSurveyRatings, MentorshipSurveyResponse } from '../../types/mentorship';

interface MentorshipSurveyModalProps {
  open: boolean;
  cycle: string;
  existingSurvey?: MentorshipSurveyResponse | null;
  onSubmit: (input: {
    ratings: MentorshipSurveyRatings;
    quote?: string;
    consentToQuote: boolean;
  }) => Promise<void>;
  onClose: () => void;
}

const RATING_DIMENSIONS: Array<{
  key: keyof MentorshipSurveyRatings;
  label: string;
  helper: string;
}> = [
  {
    key: 'overallSatisfaction',
    label: 'Overall mentorship experience',
    helper: 'How worthwhile has the programme been for you so far?',
  },
  {
    key: 'mentorSupport',
    label: 'Pairing support & engagement',
    helper: 'How supportive and responsive has your pairing felt?',
  },
  {
    key: 'communication',
    label: 'Check-in communication',
    helper: 'How smoothly have check-ins and scheduling worked?',
  },
  {
    key: 'goalsProgress',
    label: 'Progress toward goals',
    helper: 'Are you making helpful progress on academic or career goals?',
  },
];

export function MentorshipSurveyModal({
  open,
  cycle,
  existingSurvey,
  onSubmit,
  onClose,
}: MentorshipSurveyModalProps) {
  const [ratings, setRatings] = useState<MentorshipSurveyRatings>({
    overallSatisfaction: 5,
    mentorSupport: 5,
    communication: 4,
    goalsProgress: 5,
  });
  const [quote, setQuote] = useState('');
  const [consentToQuote, setConsentToQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (existingSurvey) {
      setRatings(existingSurvey.ratings);
      setQuote(existingSurvey.quote || '');
      setConsentToQuote(existingSurvey.consentToQuote);
    } else {
      setRatings({
        overallSatisfaction: 5,
        mentorSupport: 5,
        communication: 4,
        goalsProgress: 5,
      });
      setQuote('');
      setConsentToQuote(false);
    }
    setError('');
    setSubmitting(false);
  }, [open, existingSurvey]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        ratings,
        quote: quote.trim() || undefined,
        consentToQuote: Boolean(consentToQuote && quote.trim()),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save survey response.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="survey-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="survey-modal-title" className="font-display text-base font-semibold text-[#171315]">
              Cycle {cycle} Mentorship Pulse Survey
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              1-minute feedback to help WIM improve mentoring and report anonymised impact.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close survey"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {existingSurvey && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>You have already submitted a response for {cycle}. Saving updates it.</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="space-y-3">
            {RATING_DIMENSIONS.map((dim) => (
              <div
                key={dim.key}
                className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5 space-y-2"
              >
                <div>
                  <p className="text-xs font-semibold text-[#171315]">{dim.label}</p>
                  <p className="text-[11px] text-[#73666B]">{dim.helper}</p>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((score) => {
                    const selected = ratings[dim.key] === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setRatings((prev) => ({ ...prev, [dim.key]: score }))}
                        className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#B83268] bg-[#B83268] text-white'
                            : 'border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268]'
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${selected ? 'fill-white text-white' : 'text-[#B83268]'}`}
                          aria-hidden="true"
                        />
                        <span>{score}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="survey-quote" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Optional reflection / quote
            </label>
            <textarea
              id="survey-quote"
              rows={3}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="What was most valuable or what could WIM improve next cycle?"
              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-2xl border border-[#EFE2E8] bg-white p-3.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={consentToQuote}
              onChange={(e) => setConsentToQuote(e.target.checked)}
              className="mt-0.5 accent-[#B83268]"
            />
            <span className="leading-relaxed text-[#473E42]">
              <strong className="text-[#171315]">
                Allow WIM to quote my reflection anonymously
              </strong>{' '}
              in Mentorship &amp; Sponsor Impact Reports (your name is never shown, and quotes are
              included only if you also opted in to anonymised programme reports in Privacy).
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#F3E6EC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Submit survey'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
