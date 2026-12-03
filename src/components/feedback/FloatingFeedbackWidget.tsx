import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  MessageSquarePlus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { feedbackService } from '../../services/feedbackService';
import { AuthUser } from '../../types/auth';
import {
  FEEDBACK_TYPES,
  FeedbackSubmission,
  FeedbackType,
} from '../../types/helpFeedback';
import { formatDisplayDate } from '../../utils/formatters';

interface FloatingFeedbackWidgetProps {
  currentUser: AuthUser | null;
  currentPath: string;
  portalOffset?: boolean;
}

export function FloatingFeedbackWidget({
  currentUser,
  currentPath,
  portalOffset = false,
}: FloatingFeedbackWidgetProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'send' | 'mine'>('send');
  const [type, setType] = useState<FeedbackType>('Suggestion');
  const [message, setMessage] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | undefined>(undefined);
  const [screenshotFileName, setScreenshotFileName] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState(false);
  const [error, setError] = useState('');
  const [ownItems, setOwnItems] = useState<FeedbackSubmission[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !currentUser) return;
    return feedbackService.subscribeOwn(currentUser, setOwnItems);
  }, [open, currentUser]);

  const handleOpen = () => {
    setOpen(true);
    setSubmittedReceipt(false);
    setError('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const res = await feedbackService.readScreenshotFile(file);
      setScreenshotDataUrl(res.dataUrl);
      setScreenshotFileName(res.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach screenshot.');
    }
  };

  const handleClearScreenshot = () => {
    setScreenshotDataUrl(undefined);
    setScreenshotFileName(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await feedbackService.submitFeedback(currentUser, {
        type,
        message,
        screenshotDataUrl,
        screenshotFileName,
        includeContext,
        currentPath,
        currentRole: currentUser?.role ?? 'Public applicant',
      });
      setMessage('');
      handleClearScreenshot();
      setSubmittedReceipt(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Floating Feedback Button */}
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Open feedback form"
        className={`no-print fixed right-4 sm:right-6 z-40 inline-flex items-center gap-2 rounded-full border border-[#E5B8CB] bg-white/95 px-4 py-2.5 text-xs font-semibold text-[#9E2556] shadow-[0_10px_28px_-8px_rgba(140,45,85,0.28)] backdrop-blur-md hover:border-[#B83268] hover:bg-[#FDF0F5] transition-all cursor-pointer ${
          portalOffset ? 'bottom-20 sm:bottom-5' : 'bottom-5'
        }`}
      >
        <MessageSquarePlus className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
        <span>Feedback</span>
      </button>

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="floating-feedback-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
            <div className="flex items-start justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4">
              <div>
                <h2
                  id="floating-feedback-title"
                  className="font-display text-base font-semibold text-[#171315]"
                >
                  Send feedback to WIM
                </h2>
                <p className="mt-0.5 text-xs text-[#73666B]">
                  Report a bug, suggest an improvement, or ask a question.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
                aria-label="Close feedback modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {currentUser && (
              <div className="flex gap-1 border-b border-[#F3E6EC] px-6 pt-2.5">
                <button
                  type="button"
                  onClick={() => setTab('send')}
                  className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'send'
                      ? 'border-[#B83268] text-[#9E2556]'
                      : 'border-transparent text-[#665B60] hover:text-[#171315]'
                  }`}
                >
                  Send feedback
                </button>
                <button
                  type="button"
                  onClick={() => setTab('mine')}
                  className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'mine'
                      ? 'border-[#B83268] text-[#9E2556]'
                      : 'border-transparent text-[#665B60] hover:text-[#171315]'
                  }`}
                >
                  My feedback ({ownItems.length})
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {tab === 'mine' && currentUser ? (
                <div className="space-y-3">
                  {ownItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#73666B]">
                      You haven&apos;t sent any feedback yet.
                    </p>
                  ) : (
                    ownItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#473E42]">
                            {item.type}
                          </span>
                          <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556]">
                            {item.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#171315] whitespace-pre-line">{item.message}</p>
                        <p className="text-[11px] text-[#85787E]">
                          Sent {formatDisplayDate(item.createdAt.slice(0, 10))}
                          {item.pagePath ? ` · ${item.pagePath}` : ''}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              ) : submittedReceipt ? (
                <div className="py-4 text-center space-y-3">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
                  <h3 className="font-display text-sm font-semibold text-[#171315]">
                    Thank you — feedback sent!
                  </h3>
                  <p className="mx-auto max-w-sm text-xs text-[#665B60]">
                    Your note has been delivered anonymously to the WIM Chairperson&apos;s feedback
                    inbox with zero personal identifiers stored.
                  </p>
                  <div className="pt-2 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubmittedReceipt(false)}
                      className="rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] cursor-pointer"
                    >
                      Send another
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="flex items-start gap-2 rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-3 text-[11px] text-[#473E42]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#215E40]" aria-hidden="true" />
                    <span>
                      <strong>Zero PII collected:</strong> No name, email, or student number is
                      saved or sent with your feedback.
                    </span>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
                      {error}
                    </div>
                  )}

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Feedback type
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {FEEDBACK_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setType(t)}
                          className={`min-h-[36px] rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                            type === t
                              ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                              : 'border-[#EAD9E0] bg-white text-[#665B60] hover:border-[#D9B8C6]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="feedback-message"
                      className="mb-1.5 block text-xs font-medium text-[#473E42]"
                    >
                      Message *
                    </label>
                    <textarea
                      id="feedback-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe what happened, what would help, or ask a question..."
                      className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Optional screenshot (PNG, JPG, WebP · max 5 MB)
                    </span>
                    {screenshotDataUrl ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] p-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={screenshotDataUrl}
                            alt="Screenshot attachment preview"
                            className="h-10 w-10 rounded-lg object-cover border border-[#EAD9E0]"
                          />
                          <span className="truncate text-xs text-[#171315]">
                            {screenshotFileName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearScreenshot}
                          className="rounded-lg p-1.5 text-[#85787E] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          aria-label="Remove screenshot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#D9B8C6] bg-[#FAF6F8] px-3.5 py-2 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:bg-white">
                        <ImagePlus className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                        <span>Attach screenshot</span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleFileChange(e)}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeContext}
                      onChange={(e) => setIncludeContext(e.target.checked)}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <span className="text-[#473E42]">
                      Include current page (
                      <span className="font-mono text-[#171315]">{currentPath}</span>) &amp; role (
                      <span className="font-medium text-[#171315]">
                        {currentUser?.role ?? 'Public applicant'}
                      </span>
                      ) automatically
                    </span>
                  </label>

                  <div className="flex justify-end gap-2 border-t border-[#F3E6EC] pt-3">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#383034] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'Sending...' : 'Submit feedback'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
