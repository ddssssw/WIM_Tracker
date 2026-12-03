import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Printer,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { mentorshipReportService } from '../../services/mentorshipReportService';
import { AuthUser } from '../../types/auth';
import { downloadMentorshipImpactPdf } from '../../utils/reportExport';
import { WimLogo } from '../WimLogo';

interface MentorshipImpactReportModalProps {
  open: boolean;
  cycles: string[];
  activeCycle: string;
  currentUser: AuthUser;
  canEditReportCopy: boolean;
  onClose: () => void;
}

export function MentorshipImpactReportModal({
  open,
  cycles,
  activeCycle,
  currentUser,
  canEditReportCopy,
  onClose,
}: MentorshipImpactReportModalProps) {
  const [selectedCycle, setSelectedCycle] = useState(activeCycle);
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [sponsorThankYou, setSponsorThankYou] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');
  const [versionTick, setVersionTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSelectedCycle(activeCycle);
  }, [open, activeCycle]);

  const reportData = useMemo(() => {
    void versionTick;
    return mentorshipReportService.buildReportData(selectedCycle);
  }, [selectedCycle, versionTick]);

  useEffect(() => {
    if (!open) return;
    setExecutiveSummary(reportData.config.executiveSummary);
    setSponsorThankYou(reportData.config.sponsorThankYou);
    setSavedNotice('');
    setError('');
  }, [open, reportData.config.cycle, reportData.config.executiveSummary, reportData.config.sponsorThankYou]);

  if (!open) return null;

  const handleSaveCopy = async () => {
    if (!canEditReportCopy) return;
    setError('');
    setSavedNotice('');
    setSaving(true);
    try {
      await mentorshipReportService.saveConfig(currentUser, selectedCycle, {
        executiveSummary,
        sponsorThankYou,
      });
      setVersionTick((v) => v + 1);
      setSavedNotice('Summary and sponsor thank-you saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report text.');
    } finally {
      setSaving(false);
    }
  };

  const livePreviewData = {
    ...reportData,
    config: {
      ...reportData.config,
      executiveSummary,
      sponsorThankYou,
    },
  };

  return (
    <div
      className="print-report-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mentorship-impact-title"
    >
      <div className="print-report-shell flex max-h-[94vh] w-full max-w-6xl flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        {/* Top Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 id="mentorship-impact-title" className="font-display text-base font-semibold text-[#171315]">
              Mentorship Impact Report — {selectedCycle}
            </h2>
            <p className="text-xs text-[#73666B]">
              POPIA-filtered cycle metrics, survey averages, opt-in quotes, and &ge;3 participant breakdowns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select mentorship impact cycle"
              value={selectedCycle}
              onChange={(e) => setSelectedCycle(e.target.value)}
              className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs font-medium text-[#171315]"
            >
              {cycles.map((c) => (
                <option key={c} value={c}>
                  Cycle {c}
                </option>
              ))}
            </select>

            {canEditReportCopy && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveCopy()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save text'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={() => downloadMentorshipImpactPdf(livePreviewData)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
              aria-label="Close mentorship impact report"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Configuration Column */}
          <div className="no-print lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#F3E6EC] bg-[#FAF6F8]/50 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-2 rounded-2xl border border-[#EFE2E8] bg-white p-3.5 text-xs text-[#473E42]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#215E40]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-[#171315]">POPIA Safeguards Active</p>
                <p className="text-[11px] leading-relaxed text-[#665B60]">
                  • Includes <strong>{reportData.optedInParticipantsCount}</strong> opted-in
                  participants (<strong>{reportData.excludedByConsentCount}</strong> excluded who
                  did not opt in).
                  <br />• Breakdowns show counts only and automatically hide any group with fewer
                  than <strong>3</strong> people.
                  <br />• Quotes appear only when the respondent explicitly opted in to being quoted.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}
            {savedNotice && (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {!canEditReportCopy && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D6DD] bg-white px-3 py-2 text-xs text-[#665B60]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#9E2556]" />
                <span>Only Chairperson or Mentorship Lead can edit summary text.</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Editable programme summary
              </label>
              <textarea
                rows={5}
                disabled={!canEditReportCopy}
                value={executiveSummary}
                onChange={(e) => {
                  setExecutiveSummary(e.target.value);
                  setSavedNotice('');
                }}
                className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:outline-none disabled:bg-[#F7F3F5]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Thank-you note to sponsors
              </label>
              <textarea
                rows={4}
                disabled={!canEditReportCopy}
                value={sponsorThankYou}
                onChange={(e) => {
                  setSponsorThankYou(e.target.value);
                  setSavedNotice('');
                }}
                className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:outline-none disabled:bg-[#F7F3F5]"
              />
            </div>
          </div>

          {/* Right Printable Preview */}
          <div className="lg:col-span-8 p-5 sm:p-7 bg-[#FAF5F7]/50">
            <article className="print-only-report mx-auto max-w-[700px] overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white shadow-sm">
              <div className="flex items-center justify-between gap-4 bg-[#B83268] px-7 py-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white p-1.5">
                    <WimLogo size={26} />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold tracking-wide uppercase">
                      Women in Mining (WIM) at Wits
                    </p>
                    <p className="text-[11px] text-white/90">
                      Mentorship Impact Report · Cycle {selectedCycle} · Wits SMES
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                  POPIA Anonymised
                </span>
              </div>

              <div className="space-y-5 p-7">
                {/* 5 Key Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    { label: 'Mentors', value: reportData.totalMentors },
                    { label: 'Mentees', value: reportData.totalMentees },
                    { label: 'Pairings made', value: reportData.pairingsMade },
                    { label: 'Total check-ins', value: reportData.totalCheckIns },
                    { label: 'Avg / pair', value: reportData.averageCheckInsPerPair },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3 text-center"
                    >
                      <p className="font-mono text-lg font-bold text-[#171315] tabular-nums">
                        {item.value}
                      </p>
                      <p className="text-[10px] font-medium text-[#665B60]">{item.label}</p>
                    </div>
                  ))}
                </div>

                {/* Executive Summary */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Programme Summary
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                    {executiveSummary}
                  </p>
                </div>

                {/* Survey Averages (Ratings Only) */}
                <div className="rounded-xl border border-[#E5B8CB] bg-[#FDF0F5]/65 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                      Participant Survey Averages (Ratings Only)
                    </h3>
                    <span className="font-mono text-[11px] text-[#665B60]">
                      n = {reportData.surveyResponseCount} consented
                    </span>
                  </div>
                  {reportData.surveyResponseCount === 0 ? (
                    <p className="text-xs text-[#665B60]">
                      No consented survey responses collected yet for {selectedCycle}.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      {[
                        { label: 'Overall satisfaction', val: reportData.surveyAverages.overallSatisfaction },
                        { label: 'Pairing support', val: reportData.surveyAverages.mentorSupport },
                        { label: 'Communication', val: reportData.surveyAverages.communication },
                        { label: 'Goals progress', val: reportData.surveyAverages.goalsProgress },
                      ].map((row) => (
                        <div key={row.label} className="rounded-lg border border-[#EFE2E8] bg-white p-2.5">
                          <p className="font-mono text-sm font-bold text-[#171315] tabular-nums">
                            {row.val} / 5
                          </p>
                          <p className="text-[10px] text-[#665B60]">{row.label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Breakdown by Year & Field (Hide < 3) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#171315]">
                      By Year / Stage (Groups &lt; 3 hidden)
                    </h4>
                    {reportData.yearBreakdown.length === 0 ? (
                      <p className="text-[11px] text-[#73666B]">
                        No year group currently has 3 or more opted-in participants.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs">
                        {reportData.yearBreakdown.map((b) => (
                          <li key={b.label} className="flex items-center justify-between">
                            <span className="text-[#383034]">{b.label}</span>
                            <span className="font-mono font-semibold text-[#171315] tabular-nums">
                              {b.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {reportData.hiddenYearGroupCount > 0 && (
                      <p className="text-[10px] text-[#85787E]">
                        {reportData.hiddenYearGroupCount} smaller stage group(s) (&lt; 3) suppressed
                        for anonymity.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#171315]">
                      By Discipline (Groups &lt; 3 hidden)
                    </h4>
                    {reportData.fieldBreakdown.length === 0 ? (
                      <p className="text-[11px] text-[#73666B]">
                        No discipline currently has 3 or more opted-in participants.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs">
                        {reportData.fieldBreakdown.map((b) => (
                          <li key={b.label} className="flex items-center justify-between">
                            <span className="text-[#383034]">{b.label}</span>
                            <span className="font-mono font-semibold text-[#171315] tabular-nums">
                              {b.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {reportData.hiddenFieldGroupCount > 0 && (
                      <p className="text-[10px] text-[#85787E]">
                        {reportData.hiddenFieldGroupCount} smaller discipline group(s) (&lt; 3)
                        suppressed for anonymity.
                      </p>
                    )}
                  </div>
                </div>

                {/* Anonymised Quotes */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Anonymised Participant Voices (Opted-in Quotes)
                  </h3>
                  {reportData.anonymisedQuotes.length === 0 ? (
                    <p className="text-xs text-[#73666B]">
                      No participant quotes with both anonymised-report and quote consent yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {reportData.anonymisedQuotes.map((q) => (
                        <blockquote
                          key={q.id}
                          className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]/70 px-4 py-3 text-xs italic text-[#383034]"
                        >
                          &ldquo;{q.quote}&rdquo;
                          <footer className="mt-1 not-italic text-[11px] font-medium text-[#73666B]">
                            — {q.roleLabel}
                          </footer>
                        </blockquote>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sponsor Thank-You */}
                <div className="border-t border-[#F3E6EC] pt-4 space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Thank You to Our Sponsors
                  </h3>
                  <p className="text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                    {sponsorThankYou}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
