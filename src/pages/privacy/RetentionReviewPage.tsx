import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  UserX,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import {
  RetentionCandidate,
  RetentionCandidateKind,
  RetentionSettings,
} from '../../types/privacy';
import { privacyRepository } from '../../services/privacyRepository';
import { formatDisplayDate } from '../../utils/formatters';

interface RetentionReviewPageProps {
  currentUser: AuthUser;
  candidates: RetentionCandidate[];
  retentionSettings: RetentionSettings;
  archivedCycles: string[];
  onOpenSettings: () => void;
}

const KIND_LABELS: Record<RetentionCandidateKind, string> = {
  unsuccessful_application: 'Unsuccessful application',
  ended_pairing: 'Ended pairing',
  inactive_sponsor: 'Inactive sponsor',
  archived_cycle_record: 'Archived cycle',
};

export const RetentionReviewPage: React.FC<RetentionReviewPageProps> = ({
  currentUser,
  candidates,
  retentionSettings,
  archivedCycles,
  onOpenSettings,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | RetentionCandidateKind>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingBulkAction, setPendingBulkAction] = useState<'anonymise' | 'delete' | null>(
    null
  );
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const visibleCandidates = useMemo(() => {
    if (kindFilter === 'all') return candidates;
    return candidates.filter((c) => c.kind === kindFilter);
  }, [candidates, kindFilter]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedCandidates = useMemo(
    () => candidates.filter((c) => selectedSet.has(c.id)),
    [candidates, selectedSet]
  );

  const allVisibleSelected =
    visibleCandidates.length > 0 &&
    visibleCandidates.every((c) => selectedSet.has(c.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(visibleCandidates.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...visibleCandidates.map((c) => c.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const confirmBulkAction = async () => {
    if (!pendingBulkAction || selectedCandidates.length === 0) return;
    setProcessing(true);
    setFeedback(null);
    try {
      const count = await privacyRepository.executeRetentionBulkAction(
        currentUser,
        selectedCandidates,
        pendingBulkAction
      );
      setSelectedIds([]);
      setPendingBulkAction(null);
      setFeedback({
        type: 'success',
        message:
          pendingBulkAction === 'anonymise'
            ? `Anonymised ${count} record(s). Personal identifiers removed while programme counts stay intact.`
            : `Deleted ${count} record(s) under the POPIA retention review.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to complete retention action.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1A1618] tracking-tight">
            Retention Review (Chairperson only)
          </h1>
          <p className="text-xs sm:text-sm text-[#6B5A62] mt-1">
            Review records past retention cutoffs or inside archived mentorship cycles, then
            bulk anonymise or delete.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5D6DD] bg-white text-xs font-semibold text-[#1A1618] hover:bg-[#FAF5F7]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#9E2556]" />
          Retention &amp; cycle settings
        </button>
      </div>

      {/* Retention Policy Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs text-[#6B5A62]">Unsuccessful applications</p>
          <p className="text-lg font-bold text-[#1A1618] mt-1 tabular-nums">
            {retentionSettings.unsuccessfulApplicationsMonths} months
          </p>
        </div>
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs text-[#6B5A62]">Ended pairings &amp; check-ins</p>
          <p className="text-lg font-bold text-[#1A1618] mt-1 tabular-nums">
            {retentionSettings.endedPairingsMonths} months
          </p>
        </div>
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs text-[#6B5A62]">Inactive sponsor contacts</p>
          <p className="text-lg font-bold text-[#1A1618] mt-1 tabular-nums">
            {retentionSettings.inactiveSponsorsMonths} months
          </p>
        </div>
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs text-[#6B5A62] flex items-center gap-1.5">
            <Archive className="w-3.5 h-3.5 text-[#9E2556]" />
            Archived cycles
          </p>
          <p className="text-sm font-bold text-[#1A1618] mt-1.5">
            {archivedCycles.length > 0 ? archivedCycles.join(', ') : 'None'}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-[#ECF7F1] border-[#BDE5CE] text-[#176840]'
              : 'bg-[#FDE8EF] border-[#F5C2D3] text-[#9E2556]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          {feedback.message}
        </div>
      )}

      {/* Filter & Bulk Action Toolbar */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${candidates.length})` },
              { id: 'unsuccessful_application', label: 'Unsuccessful apps' },
              { id: 'ended_pairing', label: 'Ended pairings' },
              { id: 'inactive_sponsor', label: 'Inactive sponsors' },
              { id: 'archived_cycle_record', label: 'Archived cycles' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                kindFilter === tab.id
                  ? 'bg-[#9E2556] text-white'
                  : 'bg-[#FAF5F7] text-[#4F4248] hover:bg-[#F3E8ED]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#6B5A62] tabular-nums mr-1">
            {selectedCandidates.length} selected
          </span>
          <button
            type="button"
            disabled={selectedCandidates.length === 0}
            onClick={() => setPendingBulkAction('anonymise')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1618] text-white text-xs font-semibold hover:bg-[#352C30] disabled:opacity-40 transition-colors"
          >
            <UserX className="w-3.5 h-3.5" />
            Anonymise
          </button>
          <button
            type="button"
            disabled={selectedCandidates.length === 0}
            onClick={() => setPendingBulkAction('delete')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] disabled:opacity-40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Confirmation Banner/Modal */}
      {pendingBulkAction && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1618]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#EFE2E8] rounded-xl p-6 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-[#1A1618]">
              {pendingBulkAction === 'anonymise'
                ? `Anonymise ${selectedCandidates.length} selected record(s)?`
                : `Permanently delete ${selectedCandidates.length} selected record(s)?`}
            </h2>
            <p className="text-xs text-[#4F4248] leading-relaxed">
              {pendingBulkAction === 'anonymise'
                ? 'Names, emails, phone numbers, and free-text notes will be removed while keeping anonymised aggregate counts (such as check-in totals and cycle statistics).'
                : 'Selected applications, ended pairings/check-ins, or inactive sponsor records will be permanently removed from storage. This cannot be undone.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={processing}
                onClick={() => setPendingBulkAction(null)}
                className="px-3.5 py-2 rounded-lg border border-[#D4C3CB] text-xs font-semibold text-[#4F4248]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => void confirmBulkAction()}
                className="px-4 py-2 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] disabled:opacity-50"
              >
                {processing
                  ? 'Processing...'
                  : pendingBulkAction === 'anonymise'
                    ? 'Confirm anonymise'
                    : 'Confirm delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Table */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl overflow-hidden">
        {visibleCandidates.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6B5A62]">
            No records are currently past retention periods or awaiting archived-cycle review.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF5F7] border-b border-[#EFE2E8] text-[#6B5A62]">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible retention candidates"
                      className="h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
                    />
                  </th>
                  <th className="py-3 pr-3 font-semibold">Record</th>
                  <th className="py-3 pr-3 font-semibold">Category</th>
                  <th className="py-3 pr-3 font-semibold">Reference date</th>
                  <th className="py-3 pr-4 font-semibold">Retention reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE2E8]">
                {visibleCandidates.map((item) => {
                  const checked = selectedSet.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={checked ? 'bg-[#FDF5F8]' : 'hover:bg-[#FAF5F7]/60'}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(item.id)}
                          aria-label={`Select ${item.title}`}
                          className="h-4 w-4 rounded border-[#D4C3CB] text-[#9E2556] focus:ring-[#9E2556]"
                        />
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#1A1618]">{item.title}</p>
                        <p className="text-[#6B5A62]">{item.subtitle}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="inline-block px-2 py-0.5 rounded-md border border-[#E5D6DD] bg-[#FAF5F7] font-medium text-[#352C30]">
                          {KIND_LABELS[item.kind]}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#4F4248] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(item.referenceDate)}
                      </td>
                      <td className="py-3 pr-4 text-[#4F4248]">{item.reason}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
