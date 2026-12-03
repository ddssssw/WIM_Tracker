import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import {
  DATA_SUBJECT_REQUEST_STATUSES,
  DataSubjectRequest,
  DataSubjectRequestStatus,
  PiiRevealAuditEntry,
} from '../../types/privacy';
import { privacyRepository } from '../../services/privacyRepository';
import { formatDisplayDate } from '../../utils/formatters';
import { getDaysRemainingForRequest, isRequestOverdue } from '../../utils/privacy';

interface PrivacyRequestsPageProps {
  currentUser: AuthUser;
  requests: DataSubjectRequest[];
  auditLogs: PiiRevealAuditEntry[];
}

const STATUS_BADGE: Record<DataSubjectRequestStatus, string> = {
  Open: 'bg-[#FDF5F8] text-[#9E2556] border-[#F3D1DE]',
  'In progress': 'bg-[#FEF6E7] text-[#9A5B00] border-[#F4DDA8]',
  Completed: 'bg-[#ECF7F1] text-[#176840] border-[#BDE5CE]',
  Declined: 'bg-[#F3EFF1] text-[#594A51] border-[#DFD5DA]',
};

export const PrivacyRequestsPage: React.FC<PrivacyRequestsPageProps> = ({
  currentUser,
  requests,
  auditLogs,
}) => {
  const [filterMode, setFilterMode] = useState<'open' | 'overdue' | 'all'>('open');
  const [auditFilter, setAuditFilter] = useState<'all' | 'pii' | 'documents'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<DataSubjectRequestStatus>('In progress');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const openRequests = useMemo(
    () => requests.filter((r) => r.status === 'Open' || r.status === 'In progress'),
    [requests]
  );
  const overdueRequests = useMemo(
    () => requests.filter((r) => isRequestOverdue(r)),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (filterMode === 'open') {
          return r.status === 'Open' || r.status === 'In progress';
        }
        if (filterMode === 'overdue') {
          return isRequestOverdue(r);
        }
        return true;
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.requesterName.toLowerCase().includes(q) ||
          r.requesterEmail.toLowerCase().includes(q) ||
          r.details.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aOverdue = isRequestOverdue(a) ? 0 : 1;
        const bOverdue = isRequestOverdue(b) ? 0 : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [requests, filterMode, searchQuery]);

  const startHandling = (req: DataSubjectRequest) => {
    setEditingId(req.id);
    setDraftStatus(req.status === 'Open' ? 'In progress' : req.status);
    setDraftNote('');
    setFeedback(null);
  };

  const handleSaveStatus = async (requestId: string) => {
    if (!draftNote.trim()) {
      setFeedback({
        type: 'error',
        message: 'Handling note is required before updating a privacy request.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await privacyRepository.updateRequestStatus(currentUser, requestId, {
        status: draftStatus,
        note: draftNote,
      });
      setEditingId(null);
      setDraftNote('');
      setFeedback({
        type: 'success',
        message: 'Privacy request status updated and logged.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update request.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1A1618] tracking-tight">
            Privacy Requests (Chairperson only)
          </h1>
          <p className="text-xs sm:text-sm text-[#6B5A62] mt-1">
            Review and log POPIA data correction and deletion requests within the 30-day
            response window.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs font-medium text-[#6B5A62]">Open &amp; in progress</p>
          <p className="text-2xl font-bold text-[#1A1618] mt-1 tabular-nums">
            {openRequests.length}
          </p>
        </div>
        <div className="bg-white border border-[#F3D1DE] rounded-xl p-4">
          <p className="text-xs font-medium text-[#9E2556] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue (&gt;30 days)
          </p>
          <p className="text-2xl font-bold text-[#9E2556] mt-1 tabular-nums">
            {overdueRequests.length}
          </p>
        </div>
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs font-medium text-[#6B5A62]">Total requests</p>
          <p className="text-2xl font-bold text-[#1A1618] mt-1 tabular-nums">
            {requests.length}
          </p>
        </div>
        <div className="bg-white border border-[#EFE2E8] rounded-xl p-4">
          <p className="text-xs font-medium text-[#6B5A62]">Security &amp; document audit events</p>
          <p className="text-2xl font-bold text-[#1A1618] mt-1 tabular-nums">
            {auditLogs.length}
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

      {/* Filter & Search Bar */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'open', label: `Open queue (${openRequests.length})` },
              { id: 'overdue', label: `Overdue (${overdueRequests.length})` },
              { id: 'all', label: `All (${requests.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterMode === tab.id
                  ? 'bg-[#9E2556] text-white'
                  : 'bg-[#FAF5F7] text-[#4F4248] hover:bg-[#F3E8ED]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8A7780] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search requester or details..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E5D6DD] text-xs text-[#1A1618] focus:outline-none focus:ring-2 focus:ring-[#9E2556]/25"
          />
        </div>
      </div>

      {/* Requests List */}
      <div className="space-y-3">
        {filteredRequests.length === 0 ? (
          <div className="bg-white border border-[#EFE2E8] rounded-xl p-8 text-center text-sm text-[#6B5A62]">
            No privacy requests match the current filter.
          </div>
        ) : (
          filteredRequests.map((req) => {
            const overdue = isRequestOverdue(req);
            const daysRemaining = getDaysRemainingForRequest(req.dueDate);
            const isEditing = editingId === req.id;

            return (
              <div
                key={req.id}
                className={`bg-white rounded-xl border p-5 space-y-4 ${
                  overdue ? 'border-[#E69AB5] bg-[#FFFBFD]' : 'border-[#EFE2E8]'
                }`}
              >
                {overdue && (
                  <div className="rounded-lg bg-[#FDE8EF] border border-[#F5C2D3] px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-[#9E2556]">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Overdue POPIA request — {Math.abs(daysRemaining)} day(s) past 30-day due
                      date
                    </span>
                    <span className="tabular-nums">Due {formatDisplayDate(req.dueDate)}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#1A1618]">
                        {req.requesterName}
                      </h3>
                      <span className="text-xs font-medium text-[#6B5A62]">
                        {req.requesterEmail} · {req.requesterRole}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#FAF5F7] border border-[#E5D6DD] text-[#1A1618] capitalize">
                        {req.type} request
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${
                          STATUS_BADGE[req.status]
                        }`}
                      >
                        {req.status}
                      </span>
                      <span className="text-xs text-[#6B5A62] inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        Submitted {formatDisplayDate(req.createdAt.slice(0, 10))} · 30-day due{' '}
                        {formatDisplayDate(req.dueDate)}
                        {!overdue &&
                          req.status !== 'Completed' &&
                          req.status !== 'Declined' &&
                          ` (${daysRemaining}d left)`}
                      </span>
                    </div>
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startHandling(req)}
                      className="px-3 py-1.5 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] transition-colors"
                    >
                      Handle request
                    </button>
                  )}
                </div>

                <div className="rounded-lg bg-[#FAF5F7] border border-[#EFE2E8] p-3 text-xs text-[#352C30]">
                  <p className="font-semibold text-[#1A1618] mb-1">Requester message</p>
                  <p>{req.details}</p>
                </div>

                {req.notes && !isEditing && (
                  <p className="text-xs text-[#4F4248]">
                    <span className="font-semibold text-[#1A1618]">Latest handling note:</span>{' '}
                    {req.notes}
                  </p>
                )}

                {isEditing && (
                  <div className="rounded-xl border border-[#E5D6DD] bg-[#FAF5F7] p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1618] mb-1">
                          Update status
                        </label>
                        <select
                          value={draftStatus}
                          onChange={(e) =>
                            setDraftStatus(e.target.value as DataSubjectRequestStatus)
                          }
                          className="w-full rounded-lg border border-[#D4C3CB] bg-white px-3 py-2 text-xs text-[#1A1618]"
                        >
                          {DATA_SUBJECT_REQUEST_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#1A1618] mb-1">
                          Handling note (required)
                        </label>
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="Record action taken or reason for decline..."
                          className="w-full rounded-lg border border-[#D4C3CB] bg-white px-3 py-2 text-xs text-[#1A1618]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-[#D4C3CB] bg-white text-xs font-semibold text-[#4F4248]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving || !draftNote.trim()}
                        onClick={() => void handleSaveStatus(req.id)}
                        className="px-4 py-1.5 rounded-lg bg-[#9E2556] text-white text-xs font-semibold hover:bg-[#821E46] disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save status update'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Status change history */}
                {req.statusHistory.length > 0 && (
                  <div className="pt-1 border-t border-[#EFE2E8]">
                    <p className="text-xs font-semibold text-[#6B5A62] flex items-center gap-1.5 mb-2">
                      <History className="w-3.5 h-3.5" />
                      Audit trail
                    </p>
                    <div className="space-y-1">
                      {req.statusHistory.map((h) => (
                        <div
                          key={h.id}
                          className="text-xs text-[#4F4248] flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <span>
                            <span className="font-semibold text-[#1A1618]">
                              {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                            </span>{' '}
                            by {h.changedByName}
                            {h.note ? ` — "${h.note}"` : ''}
                          </span>
                          <span className="text-[11px] text-[#8A7780] tabular-nums">
                            {formatDisplayDate(h.changedAt.slice(0, 10))}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Security & Document Audit Log */}
      <div className="bg-white border border-[#EFE2E8] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#9E2556]" />
            <h2 className="text-sm font-bold text-[#1A1618]">
              Security &amp; Document Audit Log (Chairperson only)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${auditLogs.length})` },
                {
                  id: 'pii',
                  label: `PII reveals (${
                    auditLogs.filter((e) => !e.eventType || e.eventType === 'pii_reveal').length
                  })`,
                },
                {
                  id: 'documents',
                  label: `Documents (${
                    auditLogs.filter(
                      (e) =>
                        e.eventType === 'document_upload' ||
                        e.eventType === 'document_download' ||
                        e.eventType === 'document_delete'
                    ).length
                  })`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAuditFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  auditFilter === tab.id
                    ? 'bg-[#9E2556] text-white'
                    : 'bg-[#FAF5F7] text-[#4F4248] hover:bg-[#F3E8ED]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const filteredAudit = auditLogs.filter((entry) => {
            const isDoc =
              entry.eventType === 'document_upload' ||
              entry.eventType === 'document_download' ||
              entry.eventType === 'document_delete';
            if (auditFilter === 'pii') return !isDoc;
            if (auditFilter === 'documents') return isDoc;
            return true;
          });

          if (filteredAudit.length === 0) {
            return (
              <div className="rounded-lg bg-[#FAF5F7] border border-[#EFE2E8] p-4 text-xs text-[#6B5A62] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#8A7780]" />
                No audit events recorded for this filter yet.
              </div>
            );
          }

          return (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EFE2E8] text-[#6B5A62]">
                    <th className="py-2 pr-3 font-semibold">Date &amp; time</th>
                    <th className="py-2 pr-3 font-semibold">Event</th>
                    <th className="py-2 pr-3 font-semibold">Actor</th>
                    <th className="py-2 pr-3 font-semibold">Record accessed</th>
                    <th className="py-2 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE2E8]">
                  {filteredAudit.slice(0, 60).map((entry) => {
                    const eventLabel =
                      entry.eventType === 'document_upload'
                        ? 'Document upload'
                        : entry.eventType === 'document_download'
                          ? 'Document download'
                          : entry.eventType === 'document_delete'
                            ? 'Document delete'
                            : entry.eventType === 'feedback_submission'
                              ? 'Feedback submission'
                              : 'PII reveal';
                    return (
                      <tr key={entry.id}>
                        <td className="py-2 pr-3 text-[#4F4248] tabular-nums whitespace-nowrap">
                          {formatDisplayDate(entry.revealedAt.slice(0, 10))}{' '}
                          {entry.revealedAt.slice(11, 16)}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                              entry.eventType === 'document_delete'
                                ? 'bg-rose-50 text-rose-800'
                                : entry.eventType?.startsWith('document_') ||
                                    entry.eventType === 'feedback_submission'
                                  ? 'bg-[#FDF0F5] text-[#9E2556]'
                                  : 'bg-[#FAF5F7] text-[#4F4248]'
                            }`}
                          >
                            {eventLabel}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-[#1A1618] font-medium">
                          {entry.actorName}{' '}
                          <span className="text-[#6B5A62] font-normal">({entry.actorRole})</span>
                        </td>
                        <td className="py-2 pr-3 text-[#352C30]">{entry.targetLabel}</td>
                        <td className="py-2 text-[#6B5A62]">
                          {entry.fieldsRevealed.join(', ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
