import React, { useState } from 'react';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { PrivacyNoticeConfig } from '../../types/privacy';
import { formatDisplayDate } from '../../utils/formatters';
import { FloatingFeedbackWidget } from '../feedback/FloatingFeedbackWidget';
import { PrivacyFooter } from './PrivacyFooter';

interface ConsentGateScreenProps {
  user: AuthUser;
  notice: PrivacyNoticeConfig;
  previousAcceptedVersion?: string;
  onOpenPrivacyNotice: () => void;
  onAccept: (options: {
    programmeEmailsConsent: boolean;
    anonymisedReportsConsent: boolean;
  }) => Promise<void>;
  onSignOut: () => void;
}

export const ConsentGateScreen: React.FC<ConsentGateScreenProps> = ({
  user,
  notice,
  previousAcceptedVersion,
  onOpenPrivacyNotice,
  onAccept,
  onSignOut,
}) => {
  const [acceptedRequired, setAcceptedRequired] = useState(false);
  const [programmeEmailsConsent, setProgrammeEmailsConsent] = useState(false);
  const [anonymisedReportsConsent, setAnonymisedReportsConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUpdate = Boolean(
    previousAcceptedVersion && previousAcceptedVersion !== notice.version
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedRequired) {
      setError('Please confirm that you accept the WIM Privacy Notice before continuing.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAccept({
        programmeEmailsConsent,
        anonymisedReportsConsent,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save consent.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF5F7] flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl bg-white border border-[#EFE2E8] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFE2E8] bg-[#FAF5F7] flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#9E2556] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#1A1618]">
                  {isUpdate
                    ? `Updated Privacy Notice (${notice.version})`
                    : 'Privacy & POPIA Consent'}
                </h1>
                <p className="text-xs text-[#6B5A62] mt-0.5">
                  Signed in as <span className="font-semibold text-[#1A1618]">{user.displayName}</span> ({user.role})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5A62] hover:text-[#1A1618] px-2.5 py-1.5 rounded-lg border border-[#E5D6DD] bg-white"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {isUpdate ? (
              <div className="rounded-lg border border-[#F3D1DE] bg-[#FDF5F8] px-4 py-3 text-xs text-[#7F1D45]">
                Our Privacy Notice has been updated from{' '}
                <span className="font-semibold">{previousAcceptedVersion}</span> to{' '}
                <span className="font-semibold">{notice.version}</span> (updated{' '}
                {formatDisplayDate(notice.lastUpdated)}). Please review and accept to continue.
              </div>
            ) : null}

            <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF5F7] p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5A62]">
                Summary of how WIM handles personal information
              </p>
              <ul className="space-y-1.5 text-xs text-[#352C30] leading-relaxed list-disc pl-4">
                <li>
                  Women in Mining (WIM) at Wits collects only the details needed for sponsorship
                  coordination and running our mentorship programme.
                </li>
                <li>
                  Access is restricted by role: mentors and mentees only see their own pairing
                  and shared check-ins; committee members see masked contact details by default.
                </li>
                <li>
                  You can download a copy of your data, request corrections, or request deletion
                  anytime from <span className="font-semibold">My data / Privacy</span>.
                </li>
              </ul>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenPrivacyNotice}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E2556] hover:text-[#7F1D45] underline underline-offset-2"
                >
                  Read full Privacy Notice ({notice.version})
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-[#FDE8EF] border border-[#F5C2D3] px-3.5 py-2.5 text-xs font-medium text-[#9E2556]">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E5D6DD] bg-white cursor-pointer hover:border-[#B83268]/50 transition-colors">
                <input
                  type="checkbox"
                  checked={acceptedRequired}
                  onChange={(e) => setAcceptedRequired(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
                  required
                />
                <span className="text-xs sm:text-sm text-[#1A1618] leading-snug">
                  <span className="font-semibold">Required:</span> I have read the WIM Privacy
                  Notice (<span className="font-semibold">{notice.version}</span>) and consent to
                  WIM processing my personal details for programme administration.
                </span>
              </label>

              <div className="pt-1 space-y-2.5">
                <p className="text-xs font-semibold text-[#6B5A62]">
                  Optional preferences (leave unchecked to opt out)
                </p>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-[#EFE2E8] bg-[#FAF5F7]/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={programmeEmailsConsent}
                    onChange={(e) => setProgrammeEmailsConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
                  />
                  <span className="text-xs text-[#352C30] leading-snug">
                    I agree to receive WIM programme emails and mentorship check-in reminders.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-[#EFE2E8] bg-[#FAF5F7]/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={anonymisedReportsConsent}
                    onChange={(e) => setAnonymisedReportsConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
                  />
                  <span className="text-xs text-[#352C30] leading-snug">
                    I agree to my participation metrics being included in anonymised WIM programme
                    reports (no names or contact details shared).
                  </span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                disabled={!acceptedRequired || submitting}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#9E2556] text-white text-sm font-semibold hover:bg-[#821E46] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting ? 'Saving consent...' : 'Continue to workspace'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <PrivacyFooter onOpenPrivacy={onOpenPrivacyNotice} noticeVersion={notice.version} />

      <FloatingFeedbackWidget currentUser={user} currentPath="/consent-gate" />
    </div>
  );
};
