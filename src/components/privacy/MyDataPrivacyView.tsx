import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileEdit,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import {
  DataSubjectRequest,
  PrivacyNoticeConfig,
  UserConsentRecord,
} from '../../types/privacy';
import { privacyRepository } from '../../services/privacyRepository';
import { downloadCsvFile } from '../../utils/csv';
import { formatDisplayDate } from '../../utils/formatters';
import { downloadJsonFile } from '../../utils/privacy';

interface MyDataPrivacyViewProps {
  user: AuthUser;
  consent: UserConsentRecord | null;
  notice: PrivacyNoticeConfig;
  ownRequests: DataSubjectRequest[];
  onOpenPrivacyNotice?: () => void;
}

const REQUEST_STATUS_STYLES: Record<DataSubjectRequest['status'], string> = {
  Open: 'bg-[#FDF5F8] text-[#9E2556] border-[#F3D1DE]',
  'In progress': 'bg-[#FEF6E7] text-[#9A5B00] border-[#F4DDA8]',
  Completed: 'bg-[#ECF7F1] text-[#176840] border-[#BDE5CE]',
  Declined: 'bg-[#F3EFF1] text-[#594A51] border-[#DFD5DA]',
};

export const MyDataPrivacyView: React.FC<MyDataPrivacyViewProps> = ({
  user,
  consent,
  notice,
  ownRequests,
  onOpenPrivacyNotice,
}) => {
  const [programmeEmails, setProgrammeEmails] = useState(
    Boolean(consent?.programmeEmailsConsent)
  );
  const [anonymisedReports, setAnonymisedReports] = useState(
    Boolean(consent?.anonymisedReportsConsent)
  );
  const [prefsFeedback, setPrefsFeedback] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const [correctionText, setCorrectionText] = useState('');
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);

  const [deletionText, setDeletionText] = useState('');
  const [deletionConfirmed, setDeletionConfirmed] = useState(false);
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);

  const [requestFeedback, setRequestFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setProgrammeEmails(Boolean(consent?.programmeEmailsConsent));
    setAnonymisedReports(Boolean(consent?.anonymisedReportsConsent));
  }, [consent?.programmeEmailsConsent, consent?.anonymisedReportsConsent]);

  const handleSaveOptionalPreferences = async (
    nextEmails: boolean,
    nextReports: boolean
  ) => {
    setSavingPrefs(true);
    setPrefsFeedback(null);
    try {
      await privacyRepository.updateOptionalConsents(user, {
        programmeEmailsConsent: nextEmails,
        anonymisedReportsConsent: nextReports,
      });
      setPrefsFeedback('Optional consent preferences saved.');
    } catch (err) {
      setPrefsFeedback(err instanceof Error ? err.message : 'Could not update preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDownloadExport = async (format: 'json' | 'csv') => {
    setExportFeedback(null);
    try {
      const result = await privacyRepository.collectUserDataExport(user);
      if (format === 'json') {
        downloadJsonFile(`${result.filenameBase}.json`, result.jsonPayload);
      } else {
        downloadCsvFile(`${result.filenameBase}.csv`, result.csvContent);
      }
      setExportFeedback(
        `Downloaded your personal data export (${format.toUpperCase()}).`
      );
    } catch (err) {
      setExportFeedback(err instanceof Error ? err.message : 'Unable to export data.');
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestFeedback(null);
    setCorrectionSubmitting(true);
    try {
      await privacyRepository.createRequest(user, {
        type: 'correction',
        details: correctionText,
      });
      setCorrectionText('');
      setRequestFeedback({
        type: 'success',
        message: 'Correction request submitted. The Chairperson will respond within 30 days.',
      });
    } catch (err) {
      setRequestFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not submit correction request.',
      });
    } finally {
      setCorrectionSubmitting(false);
    }
  };

  const handleSubmitDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletionConfirmed) {
      setRequestFeedback({
        type: 'error',
        message: 'Please tick the confirmation box before submitting a deletion request.',
      });
      return;
    }
    setRequestFeedback(null);
    setDeletionSubmitting(true);
    try {
      await privacyRepository.createRequest(user, {
        type: 'deletion',
        details: deletionText,
      });
      setDeletionText('');
      setDeletionConfirmed(false);
      setRequestFeedback({
        type: 'success',
        message: 'Deletion request submitted. The Chairperson will review it within 30 days.',
      });
    } catch (err) {
      setRequestFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not submit deletion request.',
      });
    } finally {
      setDeletionSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Consent summary + optional toggles */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FCEBF1] text-[#9E2556] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1A1618]">
                Your POPIA Privacy &amp; Consent Record
              </h2>
              <p className="text-xs text-[#6B5A62] mt-0.5 tabular-nums">
                {consent
                  ? `Accepted Privacy Notice ${consent.noticeVersion} on ${formatDisplayDate(consent.acceptedAt.slice(0, 10))}`
                  : `Current Privacy Notice version: ${notice.version}`}
              </p>
            </div>
          </div>

          {onOpenPrivacyNotice && (
            <button
              type="button"
              onClick={onOpenPrivacyNotice}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5D6DD] text-xs font-semibold text-[#9E2556] hover:bg-[#FAF5F7]"
            >
              Read Privacy Notice
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#EFE2E8] bg-[#FAF5F7]/60 cursor-pointer">
            <input
              type="checkbox"
              checked={programmeEmails}
              disabled={savingPrefs}
              onChange={(e) => {
                const val = e.target.checked;
                setProgrammeEmails(val);
                void handleSaveOptionalPreferences(val, anonymisedReports);
              }}
              className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
            />
            <span className="text-xs text-[#352C30]">
              <span className="block font-semibold text-[#1A1618]">
                Programme emails &amp; reminders
              </span>
              Receive mentorship updates and scheduled check-in reminders.
            </span>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#EFE2E8] bg-[#FAF5F7]/60 cursor-pointer">
            <input
              type="checkbox"
              checked={anonymisedReports}
              disabled={savingPrefs}
              onChange={(e) => {
                const val = e.target.checked;
                setAnonymisedReports(val);
                void handleSaveOptionalPreferences(programmeEmails, val);
              }}
              className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
            />
            <span className="text-xs text-[#352C30]">
              <span className="block font-semibold text-[#1A1618]">
                Anonymised programme reports
              </span>
              Allow non-identifying counts to be included in society reports.
            </span>
          </label>
        </div>

        {prefsFeedback && (
          <p className="text-xs font-medium text-[#176840] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {prefsFeedback}
          </p>
        )}
      </div>

      {/* Action 1: Download my data */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#1A1618]">1. Download my data</h3>
            <p className="text-xs text-[#6B5A62] mt-0.5">
              Export all personal information held about your account, consent preferences,
              pairing details, and your own check-in notes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadExport('json')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadExport('csv')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5D6DD] bg-white text-[#1A1618] text-xs font-semibold hover:bg-[#FAF5F7] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>
        {exportFeedback && (
          <p className="text-xs font-medium text-[#176840]">{exportFeedback}</p>
        )}
      </div>

      {requestFeedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            requestFeedback.type === 'success'
              ? 'bg-[#ECF7F1] border-[#BDE5CE] text-[#176840]'
              : 'bg-[#FDE8EF] border-[#F5C2D3] text-[#9E2556]'
          }`}
        >
          {requestFeedback.message}
        </div>
      )}

      {/* Actions 2 & 3: Request correction & Request deletion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleSubmitCorrection}
          className="bg-white border border-[#EFE2E8] rounded-xl p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <FileEdit className="w-4 h-4 text-[#9E2556]" />
              <h3 className="text-sm font-bold text-[#1A1618]">2. Request correction</h3>
            </div>
            <p className="text-xs text-[#6B5A62]">
              Tell the Chairperson what personal record is inaccurate or outdated so we can
              update it.
            </p>
            <textarea
              rows={3}
              value={correctionText}
              onChange={(e) => setCorrectionText(e.target.value)}
              placeholder="Describe the field or information you would like corrected..."
              className="w-full rounded-lg border border-[#E5D6DD] px-3 py-2 text-xs text-[#1A1618] focus:outline-none focus:ring-2 focus:ring-[#9E2556]/25 focus:border-[#9E2556]"
              required
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={correctionSubmitting || !correctionText.trim()}
              className="px-4 py-2 rounded-lg bg-[#1A1618] text-white text-xs font-semibold hover:bg-[#352C30] disabled:opacity-50 transition-colors"
            >
              {correctionSubmitting ? 'Submitting...' : 'Submit correction request'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleSubmitDeletion}
          className="bg-white border border-[#EFE2E8] rounded-xl p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-[#9E2556]" />
              <h3 className="text-sm font-bold text-[#1A1618]">3. Request deletion</h3>
            </div>
            <p className="text-xs text-[#6B5A62]">
              Request removal or anonymisation of your personal details. Anonymised programme
              counts remain accurate without identifying you.
            </p>
            <textarea
              rows={3}
              value={deletionText}
              onChange={(e) => setDeletionText(e.target.value)}
              placeholder="Explain what you would like deleted or anonymised..."
              className="w-full rounded-lg border border-[#E5D6DD] px-3 py-2 text-xs text-[#1A1618] focus:outline-none focus:ring-2 focus:ring-[#9E2556]/25 focus:border-[#9E2556]"
              required
            />
            <label className="flex items-start gap-2.5 text-xs text-[#352C30] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={deletionConfirmed}
                onChange={(e) => setDeletionConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
              />
              <span>
                I confirm I want to submit this POPIA deletion request to the WIM Chairperson.
              </span>
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={
                deletionSubmitting || !deletionText.trim() || !deletionConfirmed
              }
              className="px-4 py-2 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] disabled:opacity-50 transition-colors"
            >
              {deletionSubmitting ? 'Submitting...' : 'Confirm & request deletion'}
            </button>
          </div>
        </form>
      </div>

      {/* Own Request History */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#1A1618]">My submitted privacy requests</h3>
        {ownRequests.length === 0 ? (
          <p className="text-xs text-[#6B5A62]">
            You have not submitted any correction or deletion requests yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EFE2E8]">
            {ownRequests.map((req) => (
              <div key={req.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold capitalize text-[#1A1618]">
                      {req.type} request
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${
                        REQUEST_STATUS_STYLES[req.status]
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <span className="text-xs text-[#6B5A62] tabular-nums">
                    Submitted {formatDisplayDate(req.createdAt.slice(0, 10))} · Due{' '}
                    {formatDisplayDate(req.dueDate)}
                  </span>
                </div>
                <p className="text-xs text-[#352C30]">{req.details}</p>
                {req.notes && (
                  <p className="text-xs text-[#6B5A62] bg-[#FAF5F7] rounded-md px-2.5 py-1.5">
                    <span className="font-semibold text-[#1A1618]">
                      Response ({req.handlerName || 'Chairperson'}):
                    </span>{' '}
                    {req.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
