import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  ImagePlus,
  Plus,
  Printer,
  Save,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { mentorshipReportService } from '../../services/mentorshipReportService';
import { reportRepository } from '../../services/reportRepository';
import { AuthUser } from '../../types/auth';
import {
  DeliverableCheckItem,
  REPORT_STATUSES,
  ReportPhoto,
  ReportStatus,
  SponsorImpactReport,
} from '../../types/report';
import { Sponsor } from '../../types/sponsor';
import { formatDisplayDate, formatZar, generateId, getTodayIsoDate } from '../../utils/formatters';
import { downloadSponsorReportPdf } from '../../utils/reportExport';
import { RolePermissions } from '../../utils/permissions';
import { WimLogo } from '../WimLogo';

interface SponsorReportModalProps {
  sponsor: Sponsor | null;
  allSponsors: Sponsor[];
  eventTargets: Record<string, number>;
  cycles: string[];
  activeCycle: string;
  currentUser: AuthUser;
  permissions: RolePermissions;
  onSaved: (report: SponsorImpactReport) => void;
  onClose: () => void;
}

export function SponsorReportModal({
  sponsor,
  allSponsors,
  eventTargets,
  cycles,
  activeCycle,
  currentUser,
  permissions,
  onSaved,
  onClose,
}: SponsorReportModalProps) {
  const [cycle, setCycle] = useState(activeCycle);
  const [status, setStatus] = useState<ReportStatus>('Draft');
  const [sponsorshipTier, setSponsorshipTier] = useState('Custom');
  const [amountContributed, setAmountContributed] = useState('0');
  const [eventsSupported, setEventsSupported] = useState('');
  const [deliverablesChecklist, setDeliverablesChecklist] = useState<DeliverableCheckItem[]>([]);
  const [newDeliverable, setNewDeliverable] = useState('');
  const [impactStatement, setImpactStatement] = useState('');
  const [thankYouMessage, setThankYouMessage] = useState('');
  const [includeProgrammeStats, setIncludeProgrammeStats] = useState(true);
  const [attachMentorshipReport, setAttachMentorshipReport] = useState(false);
  const [attachedMentorshipCycle, setAttachedMentorshipCycle] = useState(activeCycle);
  const [includePhotos, setIncludePhotos] = useState(false);
  const [photos, setPhotos] = useState<ReportPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    if (!sponsor) return;
    setCycle(activeCycle);
  }, [sponsor, activeCycle]);

  useEffect(() => {
    if (!sponsor) return;
    const draft = reportRepository.getOrDraftForSponsor(sponsor, cycle);
    setStatus(draft.status);
    setSponsorshipTier(draft.sponsorshipTier);
    setAmountContributed(String(draft.amountContributed));
    setEventsSupported(draft.eventsSupported);
    setDeliverablesChecklist(draft.deliverablesChecklist);
    setImpactStatement(draft.impactStatement);
    setThankYouMessage(draft.thankYouMessage);
    setIncludeProgrammeStats(draft.includeProgrammeStats);
    setAttachMentorshipReport(Boolean(draft.attachedMentorshipCycle));
    setAttachedMentorshipCycle(draft.attachedMentorshipCycle || cycle);
    setIncludePhotos(draft.includePhotos);
    setPhotos(draft.photos);
    setNewDeliverable('');
    setError('');
    setSavedMessage('');
  }, [sponsor, cycle]);

  const stats = useMemo(
    () => reportRepository.getAnonymisedProgrammeStats(allSponsors, eventTargets, cycle),
    [allSponsors, eventTargets, cycle]
  );

  const attachedMentorshipData = useMemo(
    () =>
      attachMentorshipReport
        ? mentorshipReportService.buildReportData(attachedMentorshipCycle)
        : null,
    [attachMentorshipReport, attachedMentorshipCycle]
  );

  if (!sponsor) return null;

  const canEdit = permissions.canManageSponsorReports;

  const currentReportObject: SponsorImpactReport = {
    id: `preview_${sponsor.id}_${cycle}`,
    sponsorId: sponsor.id,
    sponsorName: sponsor.companyName,
    cycle,
    status,
    sponsorshipTier: sponsorshipTier.trim() || 'Custom',
    amountContributed: Number(amountContributed) || 0,
    eventsSupported: eventsSupported.trim() || 'General Society Support',
    deliverablesChecklist,
    impactStatement,
    thankYouMessage,
    includeProgrammeStats,
    attachedMentorshipCycle: attachMentorshipReport ? attachedMentorshipCycle : undefined,
    includePhotos,
    photos,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const handleToggleDeliverable = (id: string) => {
    if (!canEdit) return;
    setDeliverablesChecklist((prev) =>
      prev.map((d) => (d.id === id ? { ...d, delivered: !d.delivered } : d))
    );
  };

  const handleAddDeliverable = () => {
    if (!canEdit || !newDeliverable.trim()) return;
    setDeliverablesChecklist((prev) => [
      ...prev,
      { id: generateId('del'), label: newDeliverable.trim(), delivered: false },
    ]);
    setNewDeliverable('');
  };

  const handleRemoveDeliverable = (id: string) => {
    if (!canEdit) return;
    setDeliverablesChecklist((prev) => prev.filter((d) => d.id !== id));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const files = Array.from(e.target.files ?? []).slice(0, 2 - photos.length);
    if (files.length === 0) return;

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setError('Only PNG or JPG images can be attached as impact photos.');
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        setError('Please keep optional impact photos under 4 MB each.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [
            ...prev.slice(0, 1),
            {
              id: generateId('photo'),
              fileName: file.name,
              caption: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
              dataUrl: reader.result as string,
            },
          ]);
          setIncludePhotos(true);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSave = async (nextStatusOverride?: ReportStatus) => {
    if (!canEdit) return;
    setError('');
    setSavedMessage('');
    setSaving(true);
    try {
      const targetStatus =
        nextStatusOverride ?? (status === 'Not started' ? 'Draft' : status);
      const saved = await reportRepository.saveReport(currentUser, sponsor, cycle, {
        status: targetStatus,
        sponsorshipTier: sponsorshipTier.trim() || 'Custom',
        amountContributed: Math.max(0, Number(amountContributed) || 0),
        eventsSupported: eventsSupported.trim() || 'General Society Support',
        deliverablesChecklist,
        impactStatement,
        thankYouMessage,
        includeProgrammeStats,
        attachedMentorshipCycle: attachMentorshipReport ? attachedMentorshipCycle : '',
        includePhotos,
        photos,
      });
      setStatus(saved.status);
      setSavedMessage(`Saved report (${saved.status}).`);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save sponsor report.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    if (canEdit) {
      await handleSave(status === 'Not started' ? 'Draft' : status);
    }
    downloadSponsorReportPdf(
      currentReportObject,
      includeProgrammeStats ? stats : null,
      attachedMentorshipData
    );
  };

  const handlePrint = async () => {
    if (canEdit) {
      await handleSave(status === 'Not started' ? 'Draft' : status);
    }
    window.print();
  };

  const inputClass =
    'w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none';

  return (
    <div
      className="print-report-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sponsor-report-title"
    >
      <div className="print-report-shell flex max-h-[94vh] w-full max-w-6xl flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        {/* Top Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4">
          <div className="min-w-0">
            <h2 id="sponsor-report-title" className="font-display text-base font-semibold text-[#171315]">
              Sponsor Impact Report — {sponsor.companyName}
            </h2>
            <p className="text-xs text-[#73666B]">
              One-page branded summary for {sponsor.companyName}. Edit text below before exporting PDF or printing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Report cycle"
              value={cycle}
              onChange={(e) => setCycle(e.target.value)}
              className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1.5 text-xs font-medium text-[#171315]"
            >
              {cycles.map((c) => (
                <option key={c} value={c}>
                  Cycle {c}
                </option>
              ))}
            </select>

            {canEdit && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save draft'}</span>
                </button>
                {status !== 'Sent' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave('Sent')}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#BDE5CE] bg-[#ECF7F1] px-3 py-1.5 text-xs font-semibold text-[#176840] hover:bg-[#DDF2E6] cursor-pointer"
                  >
                    <span>Mark Sent</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => void handlePrint()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print page</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
              aria-label="Close impact report"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Split Editor + Branded 1-Page Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Editor Panel */}
          <div className="no-print lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#F3E6EC] p-5 sm:p-6 space-y-4 bg-[#FAF6F8]/40">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}
            {savedMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {savedMessage}
              </div>
            )}

            {!canEdit && (
              <div className="rounded-xl border border-[#E5D6DD] bg-white px-3.5 py-2.5 text-xs text-[#665B60]">
                View-only mode: only the Chairperson or Sponsorship Officer can edit or mark reports Sent.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#473E42]">Report status</label>
                <select
                  disabled={!canEdit}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ReportStatus)}
                  className={inputClass}
                >
                  {REPORT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#473E42]">Tier</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={sponsorshipTier}
                  onChange={(e) => setSponsorshipTier(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#473E42]">
                  Contribution (ZAR)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEdit}
                  value={amountContributed}
                  onChange={(e) => setAmountContributed(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#473E42]">
                  Event(s) supported
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={eventsSupported}
                  onChange={(e) => setEventsSupported(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Deliverables Checklist */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#473E42]">
                Deliverables promised vs. delivered
              </label>
              <div className="space-y-1.5">
                {deliverablesChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE2E8] bg-white px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleToggleDeliverable(item.id)}
                      className="flex flex-1 items-center gap-2 text-left cursor-pointer disabled:cursor-default"
                    >
                      {item.delivered ? (
                        <CheckSquare className="h-4 w-4 text-[#215E40] shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-[#968B90] shrink-0" />
                      )}
                      <span className={item.delivered ? 'text-[#171315] font-medium' : 'text-[#473E42]'}>
                        {item.label}
                      </span>
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDeliverable(item.id)}
                        className="rounded p-1 text-[#968B90] hover:text-rose-700 cursor-pointer"
                        aria-label="Remove deliverable"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {canEdit && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newDeliverable}
                    onChange={(e) => setNewDeliverable(e.target.value)}
                    placeholder="Add deliverable item..."
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleAddDeliverable}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#EAD9E0] bg-white px-3 text-xs font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#473E42]">Impact statement</label>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={impactStatement}
                onChange={(e) => setImpactStatement(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#473E42]">
                Thank-you message from the Chairperson
              </label>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={thankYouMessage}
                onChange={(e) => setThankYouMessage(e.target.value)}
                className={inputClass}
              />
            </div>

            {/* Optional Sections */}
            <div className="space-y-2.5 rounded-2xl border border-[#EFE2E8] bg-white p-3.5 text-xs">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={includeProgrammeStats}
                  onChange={(e) => setIncludeProgrammeStats(e.target.checked)}
                  className="mt-0.5 rounded accent-[#B83268]"
                />
                <span>
                  <strong className="text-[#171315]">Include anonymised programme stats</strong>
                  <span className="block text-[11px] text-[#73666B]">
                    Mentor count, mentee count, active pairings, and events held (counts only, zero PII).
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={attachMentorshipReport}
                  onChange={(e) => setAttachMentorshipReport(e.target.checked)}
                  className="mt-0.5 rounded accent-[#B83268]"
                />
                <span className="flex-1">
                  <strong className="text-[#171315]">Attach Mentorship Impact Report</strong>
                  <span className="block text-[11px] text-[#73666B]">
                    Appends a POPIA-anonymised Mentorship Impact page (consented counts, survey
                    ratings, opt-in quotes, and &ge;3 breakdowns).
                  </span>
                </span>
              </label>

              {attachMentorshipReport && (
                <div className="pl-6">
                  <select
                    aria-label="Mentorship report cycle to attach"
                    disabled={!canEdit}
                    value={attachedMentorshipCycle}
                    onChange={(e) => setAttachedMentorshipCycle(e.target.value)}
                    className={inputClass}
                  >
                    {cycles.map((c) => (
                      <option key={c} value={c}>
                        Attach Mentorship Cycle {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={includePhotos}
                  onChange={(e) => setIncludePhotos(e.target.checked)}
                  className="mt-0.5 rounded accent-[#B83268]"
                />
                <span>
                  <strong className="text-[#171315]">Include optional event photos</strong>
                  <span className="block text-[11px] text-[#73666B]">
                    Up to 2 event photos (PNG/JPG). Confirm photo consent before sharing externally.
                  </span>
                </span>
              </label>

              {canEdit && includePhotos && photos.length < 2 && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>Add photo ({photos.length}/2)</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              )}

              {photos.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {photos.map((photo) => (
                    <div key={photo.id} className="relative rounded-lg border border-[#EFE2E8] p-1.5">
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption}
                        className="h-16 w-full rounded object-cover"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          className="absolute right-1 top-1 rounded bg-white/90 p-0.5 text-rose-700 shadow-xs cursor-pointer"
                          aria-label="Remove photo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Branded One-Page Preview */}
          <div className="lg:col-span-7 p-5 sm:p-7 bg-[#FAF5F7]/50">
            <article className="print-only-report mx-auto max-w-[680px] overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white shadow-sm">
              {/* Branded WIM Rose Header */}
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
                      Sponsor Impact Summary · Cycle {cycle} · School of Mining Engineering
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                  {status}
                </span>
              </div>

              <div className="space-y-5 p-7">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#171315]">
                    {sponsor.companyName}
                  </h3>
                  <p className="mt-1 text-xs text-[#665B60]">
                    Event(s) supported:{' '}
                    <strong className="text-[#171315]">
                      {eventsSupported || 'General Society Support'}
                    </strong>
                  </p>
                </div>

                {/* Key Contribution Strip */}
                <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E2556]">
                      Contribution
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#171315] tabular-nums">
                      {formatZar(Number(amountContributed) || 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E2556]">
                      Sponsorship tier
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#171315]">
                      {sponsorshipTier || 'Custom'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E2556]">
                      Programme cycle
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#171315]">{cycle}</p>
                  </div>
                </div>

                {/* Impact Statement */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Impact Statement
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                    {impactStatement}
                  </p>
                </div>

                {/* Deliverables */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Deliverables Promised vs. Delivered
                  </h4>
                  <ul className="mt-2 space-y-1.5">
                    {deliverablesChecklist.map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-xs">
                        <span
                          className={`mt-0.5 font-mono text-[11px] font-semibold ${
                            item.delivered ? 'text-[#215E40]' : 'text-[#85787E]'
                          }`}
                        >
                          {item.delivered ? '[Delivered]' : '[Pending]  '}
                        </span>
                        <span className="text-[#171315]">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Optional Anonymised Programme Statistics */}
                {includeProgrammeStats && (
                  <div className="rounded-xl border border-[#E5B8CB] bg-[#FDF0F5]/70 p-4 space-y-2">
                    <p className="text-xs font-bold text-[#9E2556]">
                      Anonymised WIM Programme Reach ({cycle})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="rounded-lg bg-white p-2 border border-[#EFE2E8]">
                        <p className="font-mono text-base font-bold text-[#171315] tabular-nums">
                          {stats.totalMentors}
                        </p>
                        <p className="text-[10px] text-[#665B60]">Mentors</p>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-[#EFE2E8]">
                        <p className="font-mono text-base font-bold text-[#171315] tabular-nums">
                          {stats.totalMentees}
                        </p>
                        <p className="text-[10px] text-[#665B60]">Mentees</p>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-[#EFE2E8]">
                        <p className="font-mono text-base font-bold text-[#171315] tabular-nums">
                          {stats.activePairings}
                        </p>
                        <p className="text-[10px] text-[#665B60]">Active pairings</p>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-[#EFE2E8]">
                        <p className="font-mono text-base font-bold text-[#171315] tabular-nums">
                          {stats.eventsHeld}
                        </p>
                        <p className="text-[10px] text-[#665B60]">Events held</p>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#73666B]">
                      Aggregate counts only — zero personal information shared in compliance with POPIA.
                    </p>
                  </div>
                )}

                {/* Optional Photos */}
                {includePhotos && photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {photos.slice(0, 2).map((photo) => (
                      <figure key={photo.id} className="space-y-1">
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption}
                          className="h-32 w-full rounded-xl border border-[#EFE2E8] object-cover"
                        />
                        {photo.caption && (
                          <figcaption className="text-[10px] text-[#73666B]">
                            {photo.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                )}

                {/* Chairperson Thank-You Message */}
                <div className="border-t border-[#F3E6EC] pt-4 space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                    Thank-You Message from the WIM Chairperson
                  </h4>
                  <p className="text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                    {thankYouMessage}
                  </p>
                </div>

                {/* Optional Attached Mentorship Impact Report Preview */}
                {attachMentorshipReport && attachedMentorshipData && (
                  <div className="rounded-xl border border-[#E5B8CB] bg-[#FFF8FB] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#9E2556]">
                        Attached Mentorship Impact Summary ({attachedMentorshipData.cycle})
                      </h4>
                      <span className="text-[10px] font-medium text-[#73666B]">
                        Included as Page 2 in PDF
                      </span>
                    </div>
                    <p className="text-[11px] text-[#383034]">
                      Mentors (opted in): <strong>{attachedMentorshipData.totalMentors}</strong> ·
                      Mentees (opted in): <strong>{attachedMentorshipData.totalMentees}</strong> ·
                      Pairings: <strong>{attachedMentorshipData.pairingsMade}</strong> · Total
                      check-ins: <strong>{attachedMentorshipData.totalCheckIns}</strong> (
                      {attachedMentorshipData.averageCheckInsPerPair}/pair)
                      {attachedMentorshipData.surveyResponseCount > 0 && (
                        <>
                          {' '}
                          · Survey avg:{' '}
                          <strong>{attachedMentorshipData.surveyAverages.combinedAverage}/5</strong>
                        </>
                      )}
                    </p>
                    {attachedMentorshipData.anonymisedQuotes[0] && (
                      <p className="text-[11px] italic text-[#473E42]">
                        &ldquo;{attachedMentorshipData.anonymisedQuotes[0].quote}&rdquo; —{' '}
                        <span className="not-italic text-[#73666B]">
                          {attachedMentorshipData.anonymisedQuotes[0].roleLabel}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#F3E6EC] pt-3 text-[10px] text-[#85787E]">
                  <span>Prepared {formatDisplayDate(getTodayIsoDate())}</span>
                  <span>Women in Mining (WIM) · University of the Witwatersrand</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
