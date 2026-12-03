import { AlertTriangle, CheckCircle2, Mail, X } from 'lucide-react';
import { EmailDispatchPreview } from '../../types/notification';

interface EmailPreviewModalProps {
  preview: EmailDispatchPreview | null;
  onClose: () => void;
}

export function EmailPreviewModal({ preview, onClose }: EmailPreviewModalProps) {
  if (!preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-preview-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-4">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 id="email-preview-title" className="font-display text-base font-semibold text-[#171315]">
                Email notification preview
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Template preview with POPIA consent enforcement prior to opening your email app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] cursor-pointer"
            aria-label="Close email preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* POPIA Consent Gate Banner */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
              preview.consentAllowed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {preview.consentAllowed ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            )}
            <span>{preview.consentReason}</span>
          </div>

          <div className="space-y-2 rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 text-xs">
            <div>
              <span className="font-semibold text-[#73666B]">To: </span>
              <span className="text-[#171315]">
                {preview.toName} &lt;{preview.toEmail}&gt;
              </span>
            </div>
            <div>
              <span className="font-semibold text-[#73666B]">Subject: </span>
              <span className="font-semibold text-[#171315]">{preview.subject}</span>
            </div>
            <div className="border-t border-[#E5D6DD] pt-2.5">
              <p className="whitespace-pre-line leading-relaxed text-[#2D2529]">{preview.body}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3E6EC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#383034] cursor-pointer"
          >
            Close
          </button>

          {preview.consentAllowed ? (
            <a
              href={preview.mailtoHref}
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556]"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open in email app</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E5D6DD] px-4 py-1.5 text-xs font-medium text-[#73666B] cursor-not-allowed"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Blocked by POPIA consent</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
