import React from 'react';
import { ArrowLeft, Mail, MapPin, ShieldCheck, X } from 'lucide-react';
import { PrivacyNoticeConfig } from '../types/privacy';
import { formatDisplayDate } from '../utils/formatters';

interface PrivacyNoticePageProps {
  notice: PrivacyNoticeConfig;
  mode?: 'page' | 'modal';
  onClose?: () => void;
}

export const PrivacyNoticePage: React.FC<PrivacyNoticePageProps> = ({
  notice,
  mode = 'page',
  onClose,
}) => {
  const paragraphs = notice.text.split(/\n{2,}/);

  const card = (
    <div className="bg-white border border-[#EFE2E8] rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#EFE2E8] bg-[#FAF5F7] flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#9E2556] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-[#1A1618] tracking-tight">
                Privacy Notice (POPIA)
              </h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#FCEBF1] text-[#9E2556] border border-[#F3D1DE] tabular-nums">
                Version {notice.version}
              </span>
            </div>
            <p className="text-xs text-[#6B5A62] mt-1 tabular-nums">
              Last updated {formatDisplayDate(notice.lastUpdated)} · Maintained by {notice.updatedBy}
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5D6DD] bg-white text-xs font-semibold text-[#1A1618] hover:bg-[#FAF5F7] transition-colors"
          >
            {mode === 'modal' ? (
              <>
                <X className="w-3.5 h-3.5" />
                Close
              </>
            ) : (
              <>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </>
            )}
          </button>
        )}
      </div>

      {/* Notice Body */}
      <div className="px-6 py-6 space-y-4">
        <div className="space-y-3 text-sm text-[#352C30] leading-relaxed">
          {paragraphs.map((block, index) => {
            const lines = block.split('\n');
            return (
              <div key={index} className="space-y-1.5">
                {lines.map((line, lIdx) => {
                  const isHeading =
                    /^\d+\.\s/.test(line.trim()) ||
                    (index === 0 && line.trim().toUpperCase() === line.trim() && line.trim().length > 6);
                  if (isHeading) {
                    return (
                      <h2
                        key={lIdx}
                        className="text-sm font-bold text-[#1A1618] pt-1"
                      >
                        {line}
                      </h2>
                    );
                  }
                  return (
                    <p key={lIdx} className="text-sm text-[#352C30]">
                      {line}
                    </p>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Privacy Contact Block */}
        <div className="mt-6 rounded-xl border border-[#EFE2E8] bg-[#FAF5F7] p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5A62]">
            Privacy Questions &amp; POPIA Information Contact
          </p>
          <p className="text-sm font-semibold text-[#1A1618]">{notice.contactName}</p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-xs text-[#4F4248]">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#9E2556] shrink-0" />
              <a
                href={`mailto:${notice.contactEmail}`}
                className="font-medium text-[#9E2556] hover:underline"
              >
                {notice.contactEmail}
              </a>
            </span>
            {notice.contactDetails && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#9E2556] shrink-0" />
                <span>{notice.contactDetails}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#1A1618]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Privacy Notice"
      >
        <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl shadow-xl">
          {card}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF5F7] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">{card}</div>
    </div>
  );
};
