import { useMemo, useState } from 'react';
import { Archive, Download, X } from 'lucide-react';
import { mentorshipReportService } from '../../services/mentorshipReportService';
import { reportRepository } from '../../services/reportRepository';
import { MentorshipImpactReportData, ReportStatus } from '../../types/report';
import { Sponsor } from '../../types/sponsor';
import { formatZar } from '../../utils/formatters';
import { downloadBulkReportsZip } from '../../utils/reportExport';

interface BulkReportsModalProps {
  open: boolean;
  sponsors: Sponsor[];
  eventTargets: Record<string, number>;
  cycles: string[];
  activeCycle: string;
  onExported: (count: number, cycle: string) => void;
  onClose: () => void;
}

const STATUS_BADGE: Record<ReportStatus, string> = {
  'Not started': 'bg-[#F3EFF1] text-[#594A51] border-[#DFD5DA]',
  Draft: 'bg-[#FEF6E7] text-[#9A5B00] border-[#F4DDA8]',
  Sent: 'bg-[#ECF7F1] text-[#176840] border-[#BDE5CE]',
};

export function BulkReportsModal({
  open,
  sponsors,
  eventTargets,
  cycles,
  activeCycle,
  onExported,
  onClose,
}: BulkReportsModalProps) {
  const [selectedCycle, setSelectedCycle] = useState(activeCycle);
  const [includeStatsOverride, setIncludeStatsOverride] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const confirmedSponsors = useMemo(
    () =>
      sponsors
        .filter((s) => s.status === 'Confirmed' && !s.anonymised)
        .sort((a, b) => a.companyName.localeCompare(b.companyName)),
    [sponsors]
  );

  const draftedReports = useMemo(() => {
    return confirmedSponsors.map((sponsor) => {
      const report = reportRepository.getOrDraftForSponsor(sponsor, selectedCycle);
      return {
        ...report,
        includeProgrammeStats: includeStatsOverride && report.includeProgrammeStats,
      };
    });
  }, [confirmedSponsors, selectedCycle, includeStatsOverride]);

  if (!open) return null;

  const handleBulkExport = async () => {
    setError('');
    if (draftedReports.length === 0) {
      setError('No confirmed sponsors are available to export.');
      return;
    }
    setExporting(true);
    try {
      const stats = reportRepository.getAnonymisedProgrammeStats(
        sponsors,
        eventTargets,
        selectedCycle
      );
      const attachedMap: Record<string, MentorshipImpactReportData> = {};
      draftedReports.forEach((r) => {
        if (r.attachedMentorshipCycle && !attachedMap[r.attachedMentorshipCycle]) {
          attachedMap[r.attachedMentorshipCycle] = mentorshipReportService.buildReportData(
            r.attachedMentorshipCycle
          );
        }
      });
      const count = await downloadBulkReportsZip(
        draftedReports,
        stats,
        selectedCycle,
        attachedMap
      );
      onExported(count, selectedCycle);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate ZIP archive.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-reports-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-4">
          <div className="flex items-start gap-2.5">
            <Archive className="mt-0.5 h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 id="bulk-reports-title" className="font-display text-base font-semibold text-[#171315]">
                Bulk sponsor impact reports (ZIP)
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Exports one PDF impact summary per confirmed sponsor plus a cycle summary sheet.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close bulk reports"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bulk-cycle" className="mb-1 block text-xs font-medium text-[#473E42]">
                Programme cycle
              </label>
              <select
                id="bulk-cycle"
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value)}
                className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315]"
              >
                {cycles.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-3 py-2 text-xs text-[#383034] cursor-pointer w-full min-h-[38px]">
                <input
                  type="checkbox"
                  checked={includeStatsOverride}
                  onChange={(e) => setIncludeStatsOverride(e.target.checked)}
                  className="accent-[#B83268]"
                />
                <span>Include anonymised programme stats</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#171315]">
              Confirmed sponsors included ({draftedReports.length})
            </p>
            {draftedReports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E6CFD9] p-6 text-center text-xs text-[#73666B]">
                No confirmed sponsors found.
              </div>
            ) : (
              <ul className="divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8]">
                {draftedReports.map((rep) => (
                  <li
                    key={rep.sponsorId}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#171315] truncate">{rep.sponsorName}</p>
                      <p className="text-[11px] text-[#73666B] font-mono tabular-nums">
                        {rep.sponsorshipTier} · {formatZar(rep.amountContributed)}
                      </p>
                    </div>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                        STATUS_BADGE[rep.status]
                      }`}
                    >
                      {rep.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#F3E6EC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={exporting || draftedReports.length === 0}
            onClick={() => void handleBulkExport()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-55 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exporting ? 'Building ZIP...' : 'Download Bulk ZIP'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
