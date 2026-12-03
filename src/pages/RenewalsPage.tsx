import { useMemo, useState } from 'react';
import { CalendarClock, Mail, RefreshCw, X } from 'lucide-react';
import { RenewalBucket } from '../types/notification';
import { Sponsor } from '../types/sponsor';
import { formatDisplayDate, formatZar, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';
import { RolePermissions } from '../utils/permissions';
import {
  DEFAULT_RENEWAL_EMAIL_TEMPLATE,
  RENEWAL_BUCKET_META,
  getRenewalItems,
  renderRenewalEmail,
} from '../utils/renewals';

interface RenewalsPageProps {
  sponsors: Sponsor[];
  cycles: string[];
  activeCycle: string;
  senderName: string;
  permissions: RolePermissions;
  onOpenSponsorDrawer: (sponsor: Sponsor) => void;
  onCreateRenewalFollowUps: (params: {
    sponsorIds: string[];
    followUpDate: string;
    cycle: string;
    emailSubject: string;
    emailBody: string;
  }) => Promise<void>;
}

const BUCKET_ORDER: RenewalBucket[] = ['overdue', 'due_30', 'due_60', 'due_90', 'lapsed'];

export function RenewalsPage({
  sponsors,
  cycles,
  activeCycle,
  senderName,
  permissions,
  onOpenSponsorDrawer,
  onCreateRenewalFollowUps,
}: RenewalsPageProps) {
  const today = getTodayIsoDate();
  const [bucketFilter, setBucketFilter] = useState<RenewalBucket | 'all'>('all');
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [targetCycle, setTargetCycle] = useState(activeCycle);
  const [followUpDate, setFollowUpDate] = useState(shiftIsoDate(today, 3));
  const [subjectTpl, setSubjectTpl] = useState(DEFAULT_RENEWAL_EMAIL_TEMPLATE.subject);
  const [bodyTpl, setBodyTpl] = useState(DEFAULT_RENEWAL_EMAIL_TEMPLATE.body);
  const [selectedSponsorIds, setSelectedSponsorIds] = useState<Set<string>>(() => new Set());
  const [submitting, setSubmitting] = useState(false);
  const [previewSponsorId, setPreviewSponsorId] = useState<string>('');

  const allItems = useMemo(() => getRenewalItems(sponsors, today), [sponsors, today]);

  const grouped = useMemo(() => {
    const map = new Map<RenewalBucket, typeof allItems>();
    BUCKET_ORDER.forEach((b) => map.set(b, []));
    allItems.forEach((item) => {
      map.get(item.bucket)?.push(item);
    });
    return map;
  }, [allItems]);

  const openBatchModal = (prefillBucket?: RenewalBucket) => {
    const candidates = prefillBucket
      ? grouped.get(prefillBucket) ?? []
      : allItems;
    setSelectedSponsorIds(new Set(candidates.map((i) => i.sponsor.id)));
    setTargetCycle(activeCycle);
    setFollowUpDate(shiftIsoDate(today, 3));
    setPreviewSponsorId(candidates[0]?.sponsor.id ?? '');
    setBatchModalOpen(true);
  };

  const toggleSponsorId = (id: string) => {
    setSelectedSponsorIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmBatch = async () => {
    if (selectedSponsorIds.size === 0) return;
    setSubmitting(true);
    try {
      await onCreateRenewalFollowUps({
        sponsorIds: Array.from(selectedSponsorIds),
        followUpDate,
        cycle: targetCycle,
        emailSubject: subjectTpl,
        emailBody: bodyTpl,
      });
      setBatchModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleBuckets = bucketFilter === 'all' ? BUCKET_ORDER : [bucketFilter];
  const previewSponsor =
    allItems.find((i) => i.sponsor.id === previewSponsorId)?.sponsor ??
    allItems[0]?.sponsor ??
    null;

  const renderedPreview = previewSponsor
    ? renderRenewalEmail({ subject: subjectTpl, body: bodyTpl }, previewSponsor, targetCycle, senderName)
    : null;

  return (
    <div className="space-y-6">
      {/* Top Action & Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBucketFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              bucketFilter === 'all'
                ? 'bg-[#9E2556] text-white'
                : 'bg-white border border-[#EFE2E8] text-[#4F4248] hover:border-[#D9B8C6]'
            }`}
          >
            All ({allItems.length})
          </button>
          {BUCKET_ORDER.map((bucket) => {
            const count = grouped.get(bucket)?.length ?? 0;
            return (
              <button
                key={bucket}
                type="button"
                onClick={() => setBucketFilter(bucket)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  bucketFilter === bucket
                    ? 'bg-[#9E2556] text-white'
                    : 'bg-white border border-[#EFE2E8] text-[#4F4248] hover:border-[#D9B8C6]'
                }`}
              >
                {RENEWAL_BUCKET_META[bucket].label} ({count})
              </button>
            );
          })}
        </div>

        {permissions.canManageRenewals && allItems.length > 0 && (
          <button
            type="button"
            onClick={() => openBatchModal()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create renewal follow-ups</span>
          </button>
        )}
      </div>

      {/* Grouped Renewal Sections */}
      <div className="space-y-5">
        {visibleBuckets.map((bucket) => {
          const items = grouped.get(bucket) ?? [];
          const meta = RENEWAL_BUCKET_META[bucket];

          return (
            <section
              key={bucket}
              className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3E6EC] px-6 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-[#171315]">
                      {meta.label}
                    </h2>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${meta.toneClass}`}
                    >
                      {items.length}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#73666B]">{meta.description}</p>
                </div>

                {permissions.canManageRenewals && items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openBatchModal(bucket)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
                  >
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Schedule follow-ups</span>
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <p className="px-6 py-6 text-xs text-[#85787E]">
                  No sponsors in the {meta.label.toLowerCase()} window right now.
                </p>
              ) : (
                <div className="divide-y divide-[#F5EAF0]">
                  {items.map(({ sponsor, renewalDate, daysUntilRenewal }) => {
                    const emailData = renderRenewalEmail(
                      DEFAULT_RENEWAL_EMAIL_TEMPLATE,
                      sponsor,
                      activeCycle,
                      senderName
                    );
                    const deltaLabel =
                      daysUntilRenewal < 0
                        ? `${Math.abs(daysUntilRenewal)} day(s) overdue`
                        : daysUntilRenewal === 0
                          ? 'Due today'
                          : `In ${daysUntilRenewal} day(s)`;

                    return (
                      <div
                        key={sponsor.id}
                        className="flex flex-col justify-between gap-3 px-6 py-4 hover:bg-[#FDF8FA] sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenSponsorDrawer(sponsor)}
                              className="font-display text-sm font-semibold text-[#171315] hover:text-[#B83268] text-left cursor-pointer"
                            >
                              {sponsor.companyName}
                            </button>
                            {sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None' && (
                              <span className="rounded bg-[#FAF6F8] border border-[#EFE2E8] px-2 py-0.5 text-[11px] text-[#473E42]">
                                {sponsor.sponsorshipTier}
                              </span>
                            )}
                            <span className="font-mono text-xs font-semibold text-[#B83268] tabular-nums">
                              {formatZar(sponsor.amountConfirmed || sponsor.amountRequested)}
                            </span>
                          </div>
                          <p className="text-xs text-[#665B60]">
                            {sponsor.eventPurpose || 'General Society Support'} · Confirmed:{' '}
                            <span className="font-mono">
                              {formatDisplayDate(sponsor.confirmationDate ?? '')}
                            </span>{' '}
                            · Renewal:{' '}
                            <span className="font-mono font-medium text-[#171315]">
                              {formatDisplayDate(renewalDate)}
                            </span>{' '}
                            <span className="font-medium text-[#9E2556]">({deltaLabel})</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {sponsor.email && (
                            <a
                              href={emailData.mailtoHref}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268]"
                            >
                              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Re-approach email</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenSponsorDrawer(sponsor)}
                            className="inline-flex min-h-[34px] items-center rounded-lg bg-[#FDF0F5] px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
                          >
                            Open drawer
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Create Renewal Follow-Ups & Thank-You Template Modal */}
      {batchModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="renewal-batch-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
            <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-4">
              <div>
                <h2 id="renewal-batch-title" className="font-display text-base font-semibold text-[#171315]">
                  Schedule renewal follow-ups &amp; prepare thank-you email
                </h2>
                <p className="mt-0.5 text-xs text-[#73666B]">
                  {permissions.isAdmin
                    ? 'Sets follow-up dates and logs outreach notes on selected sponsors, plus prepares pre-filled renewal emails.'
                    : 'Select sponsors and edit the pre-filled thank-you & re-approach email template to open in your email app.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] cursor-pointer"
                aria-label="Close renewal follow-up planner"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#473E42]">
                    Target programme cycle
                  </label>
                  <select
                    value={targetCycle}
                    onChange={(e) => setTargetCycle(e.target.value)}
                    className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315]"
                  >
                    {cycles.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#473E42]">
                    Follow-up reminder date
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 font-mono text-xs text-[#171315]"
                  />
                </div>
              </div>

              {/* Select Sponsors */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#171315]">
                  Sponsors ({selectedSponsorIds.size} selected)
                </p>
                <div className="max-h-40 overflow-y-auto divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8]">
                  {allItems.map(({ sponsor, bucket }) => (
                    <label
                      key={sponsor.id}
                      className="flex items-center justify-between gap-3 px-4 py-2 text-xs hover:bg-[#FAF6F8] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedSponsorIds.has(sponsor.id)}
                          onChange={() => toggleSponsorId(sponsor.id)}
                          className="accent-[#B83268]"
                        />
                        <span className="font-medium text-[#171315] truncate">
                          {sponsor.companyName}
                        </span>
                      </span>
                      <span className="text-[11px] text-[#73666B] shrink-0">
                        {RENEWAL_BUCKET_META[bucket].label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Editable Email Template */}
              <div className="space-y-3 rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#171315]">
                    Editable thank-you &amp; re-approach template
                  </p>
                  <span className="font-mono text-[10px] text-[#73666B]">
                    Tokens: {'{{contactPerson}} {{companyName}} {{amountConfirmed}} {{eventPurpose}} {{cycle}} {{senderName}}'}
                  </span>
                </div>
                <input
                  type="text"
                  aria-label="Renewal email subject"
                  value={subjectTpl}
                  onChange={(e) => setSubjectTpl(e.target.value)}
                  className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs text-[#171315]"
                />
                <textarea
                  rows={6}
                  aria-label="Renewal email body"
                  value={bodyTpl}
                  onChange={(e) => setBodyTpl(e.target.value)}
                  className="w-full rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs leading-relaxed text-[#171315]"
                />

                {renderedPreview && (
                  <div className="rounded-xl border border-[#EAD9E0] bg-white p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#9E2556]">
                        Live preview for:
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Preview email sponsor"
                          value={previewSponsor?.id ?? ''}
                          onChange={(e) => setPreviewSponsorId(e.target.value)}
                          className="rounded-lg border border-[#EAD9E0] bg-[#FAF6F8] px-2 py-1 text-[11px]"
                        >
                          {allItems.map((i) => (
                            <option key={i.sponsor.id} value={i.sponsor.id}>
                              {i.sponsor.companyName}
                            </option>
                          ))}
                        </select>
                        {previewSponsor?.email && (
                          <a
                            href={renderedPreview.mailtoHref}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FDF0F5] px-2.5 py-1 text-[11px] font-semibold text-[#9E2556] hover:bg-[#F9DCE8]"
                          >
                            <Mail className="h-3 w-3" />
                            <span>Open in email app</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-[#171315]">{renderedPreview.subject}</p>
                    <p className="text-[11px] text-[#473E42] whitespace-pre-line">
                      {renderedPreview.body}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#F3E6EC] px-6 py-4">
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#383034] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || selectedSponsorIds.size === 0}
                onClick={() => void handleConfirmBatch()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] disabled:opacity-55 cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Scheduling...'
                    : `Create follow-ups (${selectedSponsorIds.size})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
