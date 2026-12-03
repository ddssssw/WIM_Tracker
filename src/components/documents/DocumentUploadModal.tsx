import React, { useEffect, useMemo, useState } from 'react';
import { FileUp, Upload, X } from 'lucide-react';
import { documentRepository } from '../../services/documentRepository';
import { fileStorageService } from '../../services/storageService';
import { AuthUser } from '../../types/auth';
import {
  DOCUMENT_TYPES,
  DocumentType,
  MAX_DOCUMENT_SIZE_BYTES,
  SponsorDocument,
} from '../../types/document';
import { Sponsor } from '../../types/sponsor';
import { formatFileSize, getTodayIsoDate } from '../../utils/formatters';
import { RolePermissions } from '../../utils/permissions';

interface DocumentUploadModalProps {
  open: boolean;
  sponsors: Sponsor[];
  events: string[];
  cycles: string[];
  activeCycle: string;
  currentUser: AuthUser;
  permissions: RolePermissions;
  initialSponsor?: Sponsor | null;
  initialDocType?: DocumentType;
  reuploadingDoc?: SponsorDocument | null;
  onUploaded: (doc: SponsorDocument, isNewVersion: boolean) => void;
  onClose: () => void;
}

export function DocumentUploadModal({
  open,
  sponsors,
  events,
  cycles,
  activeCycle,
  currentUser,
  permissions,
  initialSponsor,
  initialDocType,
  reuploadingDoc,
  onUploaded,
  onClose,
}: DocumentUploadModalProps) {
  const allowedUploadTypes = useMemo(
    () => DOCUMENT_TYPES.filter((t) => permissions.canUploadDocumentType(t)),
    [permissions]
  );

  const activeSponsors = useMemo(
    () => sponsors.filter((s) => !s.anonymised).sort((a, b) => a.companyName.localeCompare(b.companyName)),
    [sponsors]
  );

  const [sponsorId, setSponsorId] = useState('');
  const [docType, setDocType] = useState<DocumentType>('Proposal');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [eventName, setEventName] = useState('');
  const [cycle, setCycle] = useState(activeCycle);
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFile(null);

    if (reuploadingDoc) {
      setSponsorId(reuploadingDoc.sponsorId);
      setDocType(reuploadingDoc.type);
      setTitle(reuploadingDoc.title);
      setDate(getTodayIsoDate());
      setEventName(reuploadingDoc.eventName ?? '');
      setCycle(reuploadingDoc.cycle || activeCycle);
      setNotes('');
      return;
    }

    const defaultSponsor = initialSponsor ?? activeSponsors[0] ?? null;
    setSponsorId(defaultSponsor?.id ?? '');
    const defaultType =
      initialDocType && allowedUploadTypes.includes(initialDocType)
        ? initialDocType
        : allowedUploadTypes[0] ?? 'Proposal';
    setDocType(defaultType);
    setTitle('');
    setDate(getTodayIsoDate());
    setEventName(defaultSponsor?.eventPurpose ?? '');
    setCycle(activeCycle);
    setNotes('');
  }, [open, reuploadingDoc, initialSponsor, initialDocType, activeSponsors, allowedUploadTypes, activeCycle]);

  if (!open) return null;

  const isReupload = Boolean(reuploadingDoc);
  const selectedSponsor = activeSponsors.find((s) => s.id === sponsorId) ?? null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const picked = e.target.files?.[0] ?? null;
    if (!picked) {
      setFile(null);
      return;
    }
    try {
      fileStorageService.validateFile(picked);
      setFile(picked);
      if (!isReupload && !title.trim()) {
        const cleanTitle = picked.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
        setTitle(cleanTitle);
      }
    } catch (err) {
      setFile(null);
      setError(err instanceof Error ? err.message : 'Invalid file selected.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!file) {
      setError('Select a PDF, DOCX, XLSX, PNG, or JPG file (max 10 MB).');
      return;
    }

    setSubmitting(true);
    try {
      if (reuploadingDoc) {
        const updated = await documentRepository.uploadNewVersion(
          currentUser,
          reuploadingDoc.id,
          file,
          notes
        );
        onUploaded(updated, true);
        onClose();
        return;
      }

      if (!selectedSponsor) {
        throw new Error('Choose a sponsor record for this document.');
      }
      if (!title.trim()) {
        throw new Error('Enter a clear document title.');
      }

      const created = await documentRepository.uploadNewDocument(
        currentUser,
        {
          sponsorId: selectedSponsor.id,
          sponsorName: selectedSponsor.companyName,
          type: docType,
          title: title.trim(),
          date: date || getTodayIsoDate(),
          notes: notes.trim(),
          eventName: eventName.trim() || undefined,
          cycle: cycle || activeCycle,
        },
        file
      );
      onUploaded(created, false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs sm:text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-upload-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#F3E6EC] px-6 py-4">
          <div>
            <h2 id="doc-upload-title" className="font-display text-base font-semibold text-[#171315]">
              {isReupload
                ? `Upload new version (v${(reuploadingDoc?.currentVersion.versionNumber ?? 1) + 1})`
                : 'Upload sponsor document'}
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              {isReupload
                ? `Updating "${reuploadingDoc?.title}" for ${reuploadingDoc?.sponsorName}. Prior versions remain in history.`
                : 'PDF, DOCX, XLSX, PNG, or JPG up to 10 MB. Stored behind the WIM storage adapter.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close upload modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          {!isReupload && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="doc-sponsor" className="mb-1 block text-xs font-medium text-[#473E42]">
                    Sponsor <span className="text-[#B83268]">*</span>
                  </label>
                  <select
                    id="doc-sponsor"
                    value={sponsorId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSponsorId(nextId);
                      const match = activeSponsors.find((s) => s.id === nextId);
                      if (match?.eventPurpose && !eventName) {
                        setEventName(match.eventPurpose);
                      }
                    }}
                    className={inputClass}
                  >
                    {activeSponsors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-type" className="mb-1 block text-xs font-medium text-[#473E42]">
                    Document type <span className="text-[#B83268]">*</span>
                  </label>
                  <select
                    id="doc-type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as DocumentType)}
                    className={inputClass}
                  >
                    {allowedUploadTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="doc-title" className="mb-1 block text-xs font-medium text-[#473E42]">
                  Document title <span className="text-[#B83268]">*</span>
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Signed 2026 Annual Gala MOU"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="doc-date" className="mb-1 block text-xs font-medium text-[#473E42]">
                    Document date
                  </label>
                  <input
                    id="doc-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="doc-cycle" className="mb-1 block text-xs font-medium text-[#473E42]">
                    Cycle
                  </label>
                  <select
                    id="doc-cycle"
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value)}
                    className={inputClass}
                  >
                    {cycles.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-event" className="mb-1 block text-xs font-medium text-[#473E42]">
                    Event (optional)
                  </label>
                  <input
                    id="doc-event"
                    type="text"
                    list="doc-event-options"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="Optional event link"
                    className={inputClass}
                  />
                  <datalist id="doc-event-options">
                    {events.map((ev) => (
                      <option key={ev} value={ev} />
                    ))}
                  </datalist>
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="doc-file-input" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Select file (PDF, DOCX, XLSX, PNG, JPG · max {formatFileSize(MAX_DOCUMENT_SIZE_BYTES)}){' '}
              <span className="text-[#B83268]">*</span>
            </label>
            <label
              htmlFor="doc-file-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D9B8C6] bg-[#FAF6F8] px-4 py-5 text-center transition-colors hover:border-[#B83268] hover:bg-[#FDF5F8]"
            >
              <FileUp className="h-5 w-5 text-[#B83268]" aria-hidden="true" />
              <span className="mt-1.5 text-xs font-medium text-[#171315]">
                {file ? file.name : 'Click to choose a document'}
              </span>
              <span className="mt-0.5 text-[11px] text-[#73666B] font-mono tabular-nums">
                {file
                  ? `${formatFileSize(file.size)} · Ready to upload as ${currentUser.displayName}`
                  : 'Accepted: .pdf, .docx, .xlsx, .png, .jpg'}
              </span>
              <input
                id="doc-file-input"
                type="file"
                accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label htmlFor="doc-notes" className="mb-1 block text-xs font-medium text-[#473E42]">
              {isReupload ? 'Version change note' : 'Notes (optional)'}
            </label>
            <textarea
              id="doc-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isReupload
                  ? 'e.g. Countersigned by company CSI director'
                  : 'Reference number, signatories, or context...'
              }
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#F3E6EC] pt-4 text-[11px] text-[#73666B]">
            <span>Uploading as {currentUser.displayName}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !file || allowedUploadTypes.length === 0}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-55 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submitting ? 'Uploading...' : isReupload ? 'Save version' : 'Upload'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
