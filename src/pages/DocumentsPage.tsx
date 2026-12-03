import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { documentRepository } from '../services/documentRepository';
import { AuthUser } from '../types/auth';
import {
  DOCUMENT_TYPES,
  DocumentType,
  MissingDocumentIssue,
  SponsorDocument,
} from '../types/document';
import { Sponsor } from '../types/sponsor';
import { formatDisplayDate, formatFileSize, formatZar } from '../utils/formatters';
import { RolePermissions } from '../utils/permissions';

interface DocumentsPageProps {
  documents: SponsorDocument[];
  missingIssues: MissingDocumentIssue[];
  sponsors: Sponsor[];
  events: string[];
  cycles: string[];
  currentUser: AuthUser;
  permissions: RolePermissions;
  onOpenUpload: (prefillSponsor?: Sponsor, prefillType?: DocumentType) => void;
  onOpenReupload: (doc: SponsorDocument) => void;
  onPreviewDocument: (doc: SponsorDocument) => void;
  onOpenSponsorDrawer: (sponsor: Sponsor) => void;
  onNotice: (message: string) => void;
}

export function DocumentsPage({
  documents,
  missingIssues,
  sponsors,
  events,
  cycles,
  currentUser,
  permissions,
  onOpenUpload,
  onOpenReupload,
  onPreviewDocument,
  onOpenSponsorDrawer,
  onNotice,
}: DocumentsPageProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'missing'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sponsorFilter, setSponsorFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<DocumentType | 'All'>('All');
  const [eventFilter, setEventFilter] = useState('All');
  const [cycleFilter, setCycleFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [deletingDoc, setDeletingDoc] = useState<SponsorDocument | null>(null);
  const [error, setError] = useState('');

  const allowedViewTypes = useMemo(
    () => DOCUMENT_TYPES.filter((t) => permissions.canViewDocumentType(t)),
    [permissions]
  );

  const canUploadAny = useMemo(
    () => DOCUMENT_TYPES.some((t) => permissions.canUploadDocumentType(t)),
    [permissions]
  );

  const sponsorById = useMemo(
    () => new Map(sponsors.map((s) => [s.id, s])),
    [sponsors]
  );

  const visibleMissingIssues = useMemo(() => {
    if (currentUser.role === 'Treasurer') {
      return missingIssues.filter((m) => m.missingInvoice);
    }
    if (currentUser.role === 'Sponsorship Officer') {
      return missingIssues.filter((m) => m.missingMou);
    }
    return missingIssues;
  }, [missingIssues, currentUser.role]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (sponsorFilter !== 'All' && doc.sponsorId !== sponsorFilter) return false;
      if (typeFilter !== 'All' && doc.type !== typeFilter) return false;
      if (eventFilter !== 'All' && (doc.eventName || '').trim() !== eventFilter) return false;
      if (cycleFilter !== 'All' && doc.cycle !== cycleFilter) return false;
      if (dateFrom && doc.date < dateFrom) return false;
      if (dateTo && doc.date > dateTo) return false;
      if (q) {
        const haystack = [
          doc.title,
          doc.sponsorName,
          doc.type,
          doc.notes,
          doc.eventName ?? '',
          doc.uploadedByName,
          doc.currentVersion.fileName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [documents, searchQuery, sponsorFilter, typeFilter, eventFilter, cycleFilter, dateFrom, dateTo]);

  const hasFilters =
    searchQuery.trim() !== '' ||
    sponsorFilter !== 'All' ||
    typeFilter !== 'All' ||
    eventFilter !== 'All' ||
    cycleFilter !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  const clearFilters = () => {
    setSearchQuery('');
    setSponsorFilter('All');
    setTypeFilter('All');
    setEventFilter('All');
    setCycleFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const handleDownload = async (doc: SponsorDocument) => {
    setError('');
    try {
      const res = await documentRepository.getPreviewOrDownloadUrl(
        currentUser,
        doc,
        doc.currentVersion.versionNumber,
        true
      );
      const link = document.createElement('a');
      link.href = res.url;
      link.download = res.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(res.url), 1000);
      onNotice(`Downloaded ${res.fileName} (recorded in audit log).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDoc) return;
    setError('');
    try {
      await documentRepository.deleteDocument(currentUser, deletingDoc.id);
      onNotice(`Deleted "${deletingDoc.title}" from ${deletingDoc.sponsorName}.`);
      setDeletingDoc(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
      setDeletingDoc(null);
    }
  };

  const controlClass =
    'w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div className="space-y-5">
      {/* Top Sub-tabs + Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#EFE2E8] bg-white p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#9E2556] text-white'
                : 'text-[#665B60] hover:text-[#171315]'
            }`}
          >
            All documents ({documents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('missing')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'missing'
                ? 'bg-[#9E2556] text-white'
                : 'text-[#665B60] hover:text-[#171315]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Missing documents ({visibleMissingIssues.length})</span>
          </button>
        </div>

        {canUploadAny && (
          <button
            type="button"
            onClick={() => onOpenUpload()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload document</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {activeTab === 'missing' ? (
        <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <div className="border-b border-[#F3E6EC] px-6 py-4">
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Missing documents for confirmed sponsors
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Confirmed sponsors without a signed MOU or recorded tax invoice file.
            </p>
          </div>

          {visibleMissingIssues.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#665B60]">
              Every confirmed sponsor has the required MOU and invoice files recorded.
            </div>
          ) : (
            <div className="divide-y divide-[#F5EAF0]">
              {visibleMissingIssues.map((issue) => {
                const sponsorObj = sponsorById.get(issue.sponsorId);
                return (
                  <div
                    key={issue.sponsorId}
                    className="flex flex-col justify-between gap-3 px-6 py-4 hover:bg-[#FDF8FA] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {sponsorObj ? (
                          <button
                            type="button"
                            onClick={() => onOpenSponsorDrawer(sponsorObj)}
                            className="font-display text-sm font-semibold text-[#171315] hover:text-[#B83268] text-left cursor-pointer"
                          >
                            {issue.sponsorName}
                          </button>
                        ) : (
                          <span className="font-display text-sm font-semibold text-[#171315]">
                            {issue.sponsorName}
                          </span>
                        )}
                        <span className="font-mono text-xs font-medium text-[#B83268] tabular-nums">
                          {formatZar(issue.amountConfirmed)}
                        </span>
                      </div>
                      <p className="text-xs text-[#665B60]">
                        {issue.eventName} · Stage: {issue.paymentStage}
                        {issue.hasLegacyLink ? ' · Has external link only' : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-semibold">
                        {issue.missingMou && (
                          <span className="rounded-md border border-[#F3D1DE] bg-[#FDF5F8] px-2 py-0.5 text-[#9E2556]">
                            Missing signed MOU
                          </span>
                        )}
                        {issue.missingInvoice && (
                          <span className="rounded-md border border-[#F4DDA8] bg-[#FEF6E7] px-2 py-0.5 text-[#9A5B00]">
                            Missing Invoice
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {issue.missingMou &&
                        sponsorObj &&
                        permissions.canUploadDocumentType('MOU') && (
                          <button
                            type="button"
                            onClick={() => onOpenUpload(sponsorObj, 'MOU')}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] hover:bg-[#FDF5F8] cursor-pointer"
                          >
                            <Upload className="h-3 w-3" aria-hidden="true" />
                            <span>Upload MOU</span>
                          </button>
                        )}
                      {issue.missingInvoice &&
                        sponsorObj &&
                        permissions.canUploadDocumentType('Invoice') && (
                          <button
                            type="button"
                            onClick={() => onOpenUpload(sponsorObj, 'Invoice')}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] hover:bg-[#FDF5F8] cursor-pointer"
                          >
                            <Upload className="h-3 w-3" aria-hidden="true" />
                            <span>Upload Invoice</span>
                          </button>
                        )}
                      {sponsorObj && (
                        <button
                          type="button"
                          onClick={() => onOpenSponsorDrawer(sponsorObj)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FAF6F8] px-3 py-1.5 text-xs font-medium text-[#473E42] hover:bg-[#F3E8ED] cursor-pointer"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>Open drawer</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Filter Bar */}
          <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-4 sm:p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968B90]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, sponsor, filename, notes..."
                  aria-label="Search documents"
                  className={`${controlClass} pl-8.5`}
                />
              </div>

              <select
                aria-label="Filter by sponsor"
                value={sponsorFilter}
                onChange={(e) => setSponsorFilter(e.target.value)}
                className={controlClass}
              >
                <option value="All">All sponsors</option>
                {sponsors
                  .filter((s) => !s.anonymised)
                  .sort((a, b) => a.companyName.localeCompare(b.companyName))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.companyName}
                    </option>
                  ))}
              </select>

              <select
                aria-label="Filter by document type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as DocumentType | 'All')}
                className={controlClass}
              >
                <option value="All">All allowed types</option>
                {allowedViewTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by event"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className={controlClass}
              >
                <option value="All">All events</option>
                {events.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by cycle"
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
                className={controlClass}
              >
                <option value="All">All cycles</option>
                {cycles.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] pt-3 text-xs text-[#73666B]">
              <div className="flex flex-wrap items-center gap-2">
                <span>Date range:</span>
                <input
                  type="date"
                  aria-label="Date from"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 font-mono text-xs text-[#171315]"
                />
                <span>to</span>
                <input
                  type="date"
                  aria-label="Date to"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 font-mono text-xs text-[#171315]"
                />
              </div>

              <div className="flex items-center gap-3">
                <span>
                  Showing {filteredDocs.length} of {documents.length} document
                  {documents.length === 1 ? '' : 's'}
                </span>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Documents List */}
          <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
            {filteredDocs.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <FileArchive className="mx-auto h-7 w-7 text-[#C4AEB8]" aria-hidden="true" />
                <p className="text-sm font-medium text-[#171315]">No documents match these filters</p>
                <p className="text-xs text-[#73666B]">
                  {currentUser.role === 'Treasurer'
                    ? 'Treasurer view displays Invoices and Proof of payment files.'
                    : currentUser.role === 'Sponsorship Officer'
                      ? 'Sponsorship Officer view displays Proposals and MOUs.'
                      : 'Upload a Proposal, MOU, Invoice, Proof of payment, Logo, or Report.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#F3E6EC] bg-[#FAF6F8]/70 text-[11px] font-semibold text-[#665B60]">
                      <th className="py-3 pl-6 pr-3">Document</th>
                      <th className="py-3 px-3">Sponsor &amp; event</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Date &amp; cycle</th>
                      <th className="py-3 px-3">Uploaded by</th>
                      <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EAF0]">
                    {filteredDocs.map((doc) => {
                      const sponsorObj = sponsorById.get(doc.sponsorId);
                      const canReupload = permissions.canUploadDocumentType(doc.type);
                      return (
                        <tr key={doc.id} className="hover:bg-[#FDF8FA] transition-colors">
                          <td className="py-3.5 pl-6 pr-3">
                            <button
                              type="button"
                              onClick={() => onPreviewDocument(doc)}
                              className="text-left font-medium text-[#171315] hover:text-[#B83268] cursor-pointer"
                            >
                              {doc.title}
                            </button>
                            <p className="text-[11px] text-[#85787E] font-mono">
                              {doc.currentVersion.fileName} · v{doc.currentVersion.versionNumber} ·{' '}
                              {formatFileSize(doc.currentVersion.sizeBytes)}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            {sponsorObj ? (
                              <button
                                type="button"
                                onClick={() => onOpenSponsorDrawer(sponsorObj)}
                                className="font-medium text-[#171315] hover:text-[#B83268] cursor-pointer"
                              >
                                {doc.sponsorName}
                              </button>
                            ) : (
                              <span className="font-medium text-[#171315]">{doc.sponsorName}</span>
                            )}
                            {doc.eventName && (
                              <p className="text-[11px] text-[#73666B]">{doc.eventName}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556] whitespace-nowrap">
                              {doc.type}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[11px] text-[#473E42] whitespace-nowrap tabular-nums">
                            <div>{formatDisplayDate(doc.date)}</div>
                            <div className="text-[#85787E]">{doc.cycle}</div>
                          </td>
                          <td className="py-3.5 px-3 text-[#473E42]">{doc.uploadedByName}</td>
                          <td className="py-3.5 pl-3 pr-6">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onPreviewDocument(doc)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 text-[11px] font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                                title="Preview & version history"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>Preview</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDownload(doc)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                                aria-label={`Download ${doc.title}`}
                                title="Download"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              {canReupload && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReupload(doc)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                                  aria-label={`Upload new version for ${doc.title}`}
                                  title="Upload new version"
                                >
                                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {permissions.canDeleteDocuments && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingDoc(doc)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#968B90] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                  aria-label={`Delete ${doc.title}`}
                                  title="Delete (Chairperson only)"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={deletingDoc !== null}
        title="Delete sponsor document?"
        description={
          deletingDoc
            ? `Permanently delete "${deletingDoc.title}" (${deletingDoc.versions.length} version(s)) from ${deletingDoc.sponsorName}? This will be recorded in the audit log.`
            : ''
        }
        confirmLabel="Delete document"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingDoc(null)}
      />
    </div>
  );
}
