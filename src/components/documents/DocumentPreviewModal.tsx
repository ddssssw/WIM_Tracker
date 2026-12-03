import { useEffect, useState } from 'react';
import { Download, FileText, History, Upload, X } from 'lucide-react';
import { documentRepository } from '../../services/documentRepository';
import { AuthUser } from '../../types/auth';
import { SponsorDocument, SponsorDocumentVersion } from '../../types/document';
import { formatDisplayDate, formatFileSize } from '../../utils/formatters';

interface DocumentPreviewModalProps {
  doc: SponsorDocument | null;
  currentUser: AuthUser;
  canUploadNewVersion: boolean;
  onRequestNewVersion: (doc: SponsorDocument) => void;
  onClose: () => void;
}

export function DocumentPreviewModal({
  doc,
  currentUser,
  canUploadNewVersion,
  onRequestNewVersion,
  onClose,
}: DocumentPreviewModalProps) {
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!doc) {
      setSelectedVersion(null);
      setPreviewUrl(null);
      return;
    }
    setSelectedVersion(doc.currentVersion.versionNumber);
  }, [doc]);

  useEffect(() => {
    if (!doc || selectedVersion === null) return;
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError('');

    void documentRepository
      .getPreviewOrDownloadUrl(currentUser, doc, selectedVersion, false)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        createdUrl = res.url;
        setPreviewUrl(res.url);
        setPreviewMime(res.mimeType);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to preview document.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc, selectedVersion, currentUser]);

  if (!doc) return null;

  const activeVersionObj: SponsorDocumentVersion =
    doc.versions.find((v) => v.versionNumber === selectedVersion) ?? doc.currentVersion;

  const handleDownloadVersion = async (versionNumber: number) => {
    try {
      const res = await documentRepository.getPreviewOrDownloadUrl(
        currentUser,
        doc,
        versionNumber,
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
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const isSeededPlaceholder = activeVersionObj.storageKey.startsWith('seed/');
  const canRenderImage = previewMime.startsWith('image/') && !isSeededPlaceholder;
  const canRenderPdf = previewMime === 'application/pdf' && !isSeededPlaceholder;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556]">
                {doc.type}
              </span>
              <span className="font-mono text-[11px] text-[#73666B]">
                v{activeVersionObj.versionNumber} · {doc.cycle}
              </span>
            </div>
            <h2
              id="doc-preview-title"
              className="mt-1 font-display text-base font-semibold text-[#171315] truncate"
            >
              {doc.title}
            </h2>
            <p className="text-xs text-[#665B60]">
              {doc.sponsorName}
              {doc.eventName ? ` · ${doc.eventName}` : ''} · {formatDisplayDate(doc.date)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canUploadNewVersion && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestNewVersion(doc);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New version</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleDownloadVersion(activeVersionObj.versionNumber)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#B83268] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
              aria-label="Close document preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* File Preview Box */}
          <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4">
            {loading ? (
              <p className="py-10 text-center text-xs text-[#73666B]">Loading preview...</p>
            ) : canRenderImage && previewUrl ? (
              <div className="flex justify-center">
                <img
                  src={previewUrl}
                  alt={doc.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[380px] rounded-xl border border-[#EFE2E8] object-contain"
                />
              </div>
            ) : canRenderPdf && previewUrl ? (
              <iframe
                title={doc.title}
                src={previewUrl}
                className="h-[380px] w-full rounded-xl border border-[#EFE2E8] bg-white"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
                <FileText className="h-8 w-8 text-[#B83268]" aria-hidden="true" />
                <p className="font-mono text-xs font-semibold text-[#171315]">
                  {activeVersionObj.fileName}
                </p>
                <p className="text-xs text-[#665B60]">
                  {formatFileSize(activeVersionObj.sizeBytes)} · Uploaded{' '}
                  {formatDisplayDate(activeVersionObj.uploadedAt.slice(0, 10))} by{' '}
                  {activeVersionObj.uploadedByName}
                </p>
                {doc.notes && (
                  <p className="max-w-md text-xs text-[#473E42] pt-1">{doc.notes}</p>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadVersion(activeVersionObj.versionNumber)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download file</span>
                </button>
              </div>
            )}
          </div>

          {/* Version History */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold text-[#171315]">
                <History className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                <span>Version history ({doc.versions.length})</span>
              </h3>
              <span className="text-[11px] text-[#73666B]">
                Downloads and uploads are recorded in the audit log
              </span>
            </div>

            <div className="divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8] bg-white">
              {doc.versions.map((ver) => {
                const isSelected = ver.versionNumber === activeVersionObj.versionNumber;
                return (
                  <div
                    key={ver.versionNumber}
                    className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs ${
                      isSelected ? 'bg-[#FDF8FA]' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#9E2556]">
                          v{ver.versionNumber}
                        </span>
                        <span className="font-medium text-[#171315] truncate">{ver.fileName}</span>
                        {ver.versionNumber === doc.currentVersion.versionNumber && (
                          <span className="rounded bg-[#ECF7F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#176840]">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#73666B]">
                        {formatDisplayDate(ver.uploadedAt.slice(0, 10))} · {ver.uploadedByName} ·{' '}
                        <span className="font-mono">{formatFileSize(ver.sizeBytes)}</span>
                        {ver.notes ? ` — ${ver.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedVersion(ver.versionNumber)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          isSelected
                            ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                            : 'border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268]'
                        }`}
                      >
                        {isSelected ? 'Viewing' : 'Select'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadVersion(ver.versionNumber)}
                        className="rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
