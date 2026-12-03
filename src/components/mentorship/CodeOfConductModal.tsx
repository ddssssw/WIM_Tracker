import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { MentorshipCodeOfConduct } from '../../types/mentorship';
import { formatDateTimeDisplay } from '../../utils/mentorship';

interface CodeOfConductModalProps {
  open: boolean;
  codeOfConduct: MentorshipCodeOfConduct;
  canEdit: boolean;
  onSave: (updates: { version: string; text: string }) => Promise<void>;
  onClose: () => void;
}

export function CodeOfConductModal({
  open,
  codeOfConduct,
  canEdit,
  onSave,
  onClose,
}: CodeOfConductModalProps) {
  const [version, setVersion] = useState(codeOfConduct.version);
  const [text, setText] = useState(codeOfConduct.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setVersion(codeOfConduct.version);
    setText(codeOfConduct.text);
    setError('');
  }, [open, codeOfConduct]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!version.trim() || !text.trim()) {
      setError('Version label and Code of Conduct text are both required.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ version: version.trim(), text: text.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Code of Conduct.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/25 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coc-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <div>
              <h2 id="coc-modal-title" className="font-display text-base font-semibold text-[#171315]">
                Mentorship Code of Conduct
              </h2>
              <p className="text-xs text-[#73666B]">
                Updated {formatDateTimeDisplay(codeOfConduct.updatedAt)} by{' '}
                {codeOfConduct.updatedBy}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close Code of Conduct editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="coc-modal-version" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Version label *
            </label>
            <input
              id="coc-modal-version"
              type="text"
              required
              disabled={!canEdit}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="e.g. v1.1 (2026/27)"
              className="w-full min-h-[42px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 font-mono text-sm text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none disabled:opacity-70"
            />
            <p className="mt-1 text-[11px] text-[#73666B]">
              Every applicant record stores the exact version and timestamp they agreed to.
            </p>
          </div>

          <div>
            <label htmlFor="coc-modal-text" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Code of Conduct text *
            </label>
            <textarea
              id="coc-modal-text"
              rows={12}
              required
              disabled={!canEdit}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none disabled:opacity-70"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#F3E6EC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] cursor-pointer"
            >
              Close
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Code of Conduct'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
