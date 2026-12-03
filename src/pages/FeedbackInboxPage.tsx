import { useMemo, useState } from 'react';
import {
  Download,
  Image,
  Lock,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { feedbackService } from '../services/feedbackService';
import { AuthUser } from '../types/auth';
import {
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
  FeedbackStatus,
  FeedbackSubmission,
  FeedbackType,
} from '../types/helpFeedback';
import { downloadCsvFile } from '../utils/csv';
import { formatDisplayDate, getTodayIsoDate } from '../utils/formatters';

interface FeedbackInboxPageProps {
  currentUser: AuthUser;
  items: FeedbackSubmission[];
  committeeNames: string[];
}

const STATUS_STYLE: Record<FeedbackStatus, string> = {
  New: 'bg-[#FDF0F5] text-[#9E2556] border border-[#E5B8CB]',
  'In progress': 'bg-amber-50 text-amber-900 border border-amber-200',
  Done: 'bg-[#EDF7F2] text-[#215E40] border border-[#CFE8DA]',
  "Won't do": 'bg-[#F4EFF1] text-[#665B60] border border-[#E2D6DC]',
};

export function FeedbackInboxPage({
  currentUser,
  items,
  committeeNames,
}: FeedbackInboxPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FeedbackType | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | 'All'>('All');
  const [notesDraftById, setNotesDraftById] = useState<Record<string, string>>({});
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    dataUrl: string;
    fileName?: string;
  } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.message.toLowerCase().includes(q) ||
        (item.pagePath || '').toLowerCase().includes(q) ||
        (item.userRole || '').toLowerCase().includes(q) ||
        (item.internalNotes || '').toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, statusFilter, searchQuery]);

  if (currentUser.role !== 'Chairperson') {
    return (
      <div className="rounded-2xl border border-[#EFE2E8] bg-white p-8 text-center space-y-2">
        <Lock className="mx-auto h-6 w-6 text-[#9E2556]" aria-hidden="true" />
        <p className="font-display text-sm font-semibold text-[#171315]">
          Chairperson access only
        </p>
        <p className="text-xs text-[#665B60]">
          The Feedback inbox is restricted to the WIM Chairperson.
        </p>
      </div>
    );
  }

  const handleExportCsv = () => {
    const csv = feedbackService.exportFeedbackCsv(filteredItems);
    downloadCsvFile(`wim-feedback-inbox-${getTodayIsoDate()}.csv`, csv);
  };

  const handleUpdate = async (
    id: string,
    updates: {
      status?: FeedbackStatus;
      assigneeName?: string;
      internalNotes?: string;
    }
  ) => {
    await feedbackService.updateFeedback(currentUser, id, updates);
    setSavedId(id);
    window.setTimeout(() => setSavedId((curr) => (curr === id ? null : curr)), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/90 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF0F5] text-[#B83268]">
              <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[#171315]">
                  Feedback Inbox ({items.length})
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF6F8] border border-[#EAD9E0] px-2 py-0.5 text-[11px] font-medium text-[#473E42]">
                  <ShieldCheck className="h-3 w-3 text-[#215E40]" aria-hidden="true" />
                  Zero-PII submissions
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Chairperson triage queue for anonymous bugs, suggestions, and questions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredItems.length === 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#F3E6EC] pt-4 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968B90]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search message, page, or notes..."
              className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] pl-9 pr-3.5 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter feedback by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as FeedbackType | 'All')}
            className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315]"
          >
            <option value="All">All types</option>
            {FEEDBACK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter feedback by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FeedbackStatus | 'All')}
            className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315]"
          >
            <option value="All">All statuses</option>
            {FEEDBACK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Submissions List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-8 text-center text-xs text-[#73666B]">
          No feedback items match the current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const notesVal =
              notesDraftById[item.id] !== undefined
                ? notesDraftById[item.id]
                : item.internalNotes || '';

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 shadow-[0_1px_2px_rgba(23,19,21,0.03)] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[#EAD9E0] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-semibold text-[#171315]">
                      {item.type}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        STATUS_STYLE[item.status]
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.userRole && (
                      <span className="rounded-md bg-[#F4EFF1] px-2 py-0.5 text-[11px] text-[#473E42]">
                        Role: {item.userRole}
                      </span>
                    )}
                    {item.pagePath && (
                      <span className="font-mono text-[11px] text-[#73666B]">
                        {item.pagePath}
                      </span>
                    )}
                    <span className="text-[11px] text-[#85787E]">
                      {formatDisplayDate(item.createdAt.slice(0, 10))}
                    </span>
                  </div>

                  {item.screenshotDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewScreenshot({
                          dataUrl: item.screenshotDataUrl!,
                          fileName: item.screenshotFileName,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
                    >
                      <Image className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View screenshot</span>
                    </button>
                  )}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-[#171315] whitespace-pre-line">
                  {item.message}
                </p>

                <div className="grid grid-cols-1 gap-3 border-t border-[#F3E6EC] pt-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-medium text-[#665B60]">
                      Status
                    </label>
                    <select
                      value={item.status}
                      onChange={(e) =>
                        void handleUpdate(item.id, {
                          status: e.target.value as FeedbackStatus,
                        })
                      }
                      className="w-full min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1 text-xs text-[#171315]"
                    >
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-medium text-[#665B60]">
                      Assignee
                    </label>
                    <select
                      value={item.assigneeName || ''}
                      onChange={(e) =>
                        void handleUpdate(item.id, { assigneeName: e.target.value })
                      }
                      className="w-full min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1 text-xs text-[#171315]"
                    >
                      <option value="">Unassigned</option>
                      {committeeNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-medium text-[#665B60]">
                      Internal notes
                    </label>
                    <input
                      type="text"
                      value={notesVal}
                      onChange={(e) =>
                        setNotesDraftById((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Add triage or resolution note..."
                      className="w-full min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1 text-xs text-[#171315]"
                    />
                  </div>

                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdate(item.id, { internalNotes: notesVal })
                      }
                      className="w-full min-h-[36px] rounded-xl bg-[#FDF0F5] px-3 py-1 text-xs font-semibold text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
                    >
                      {savedId === item.id ? 'Saved' : 'Save note'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Screenshot Lightbox */}
      {previewScreenshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFE2E8] px-4 py-3">
              <span className="text-xs font-semibold text-[#171315]">
                {previewScreenshot.fileName || 'Attached screenshot'}
              </span>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                className="rounded-lg p-1 text-[#73666B] hover:bg-[#FAF0F4] cursor-pointer"
                aria-label="Close screenshot preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto p-4 bg-[#FAF6F8]">
              <img
                src={previewScreenshot.dataUrl}
                alt={previewScreenshot.fileName || 'Feedback screenshot'}
                className="mx-auto max-h-[70vh] rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
