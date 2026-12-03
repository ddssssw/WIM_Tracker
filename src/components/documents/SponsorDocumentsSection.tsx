import { useState } from 'react';
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { documentRepository } from '../../services/documentRepository';
import { AuthUser } from '../../types/auth';
import { DOCUMENT_TYPES, SponsorDocument } from '../../types/document';
import { Sponsor } from '../../types/sponsor';
import { formatDisplayDate, formatFileSize } from '../../utils/formatters';
import { RolePermissions } from '../../utils/permissions';
import { ConfirmDialog } from '../ConfirmDialog';

interface SponsorDocumentsSectionProps {
  sponsor: Sponsor;
  documents: SponsorDocument[];
  currentUser: AuthUser;
  permissions: RolePermissions;
  onOpenUpload: (sponsor: Sponsor) => void;
  onOpenReupload: (doc: SponsorDocument) => void;
  onPreviewDocument: (doc: SponsorDocument) => void;
  onDeleted: (doc: SponsorDocument) => void;
}

export function SponsorDocumentsSection({
  sponsor,
  documents,
  currentUser,
  permissions,
  onOpenUpload,
  onOpenReupload,
  onPreviewDocument,
  onDeleted,
}: SponsorDocumentsSectionProps) {
  const [deletingDoc, setDeletingDoc] = useState<SponsorDocument | null>(null);
  const [error, setError] = useState('');

  if (!permissions.canViewDocuments) return null;

  const sponsorDocs = documents.filter(
    (d) => d.sponsorId === sponsor.id && permissions.canViewDocumentType(d.type)
  );
  const canUploadAny = DOCUMENT_TYPES.some((t) => permissions.canUploadDocumentType(t));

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDoc) return;
    setError('');
    try {
      await documentRepository.deleteDocument(currentUser, deletingDoc.id);
      const deleted = deletingDoc;
      setDeletingDoc(null);
      onDeleted(deleted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
      setDeletingDoc(null);
    }
  };

  return (
    <div className="space-y-3 border-t border-[#F3E6EC] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xs font-semibold text-[#171315]">
            Documents ({sponsorDocs.length})
          </h3>
          <p className="text-[11px] text-[#73666B]">
            MOUs, proposals, invoices, payment proofs, and logos with version history.
          </p>
        </div>

        {canUploadAny && (
          <button
            type="button"
            onClick={() => onOpenUpload(sponsor)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] hover:bg-[#FDF5F8] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload file</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      {sponsorDocs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E6CFD9] bg-[#FAF6F8]/60 p-4 text-center text-xs text-[#73666B]">
          No uploaded files visible for your role yet.
        </div>
      ) : (
        <ul className="divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8] bg-white">
          {sponsorDocs.map((doc) => {
            const canReupload = permissions.canUploadDocumentType(doc.type);
            return (
              <li key={doc.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-[#B83268] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#171315] truncate">{doc.title}</span>
                    <span className="rounded bg-[#FDF0F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#9E2556]">
                      {doc.type}
                    </span>
                    <span className="font-mono text-[10px] text-[#85787E]">
                      v{doc.currentVersion.versionNumber}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#73666B]">
                    {formatDisplayDate(doc.date)} · {doc.uploadedByName} ·{' '}
                    <span className="font-mono">{formatFileSize(doc.currentVersion.sizeBytes)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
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
                    title="Download latest version"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {canReupload && (
                    <button
                      type="button"
                      onClick={() => onOpenReupload(doc)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                      aria-label={`Upload new version of ${doc.title}`}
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
                      title="Delete document (Chairperson only)"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={deletingDoc !== null}
        title="Delete document?"
        description={
          deletingDoc
            ? `This will permanently remove "${deletingDoc.title}" (${deletingDoc.versions.length} version${deletingDoc.versions.length === 1 ? '' : 's'}) for ${deletingDoc.sponsorName} and log the deletion.`
            : ''
        }
        confirmLabel="Delete document"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingDoc(null)}
      />
    </div>
  );
}
