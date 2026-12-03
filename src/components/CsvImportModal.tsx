import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Upload,
  X,
} from 'lucide-react';
import { SPONSOR_FIELDS, SponsorFieldKey, SponsorInput } from '../types/sponsor';
import {
  autoMapCsvHeaders,
  downloadCsvFile,
  generateCsvTemplate,
  parseCsvText,
  validateAndTransformCsvRows,
} from '../utils/csv';
import { formatDisplayDate, formatZar } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (
    records: SponsorInput[],
    mode: 'add' | 'merge'
  ) => Promise<{ added: number; updated: number }>;
}

type ImportStep = 'upload' | 'map' | 'preview';

export function CsvImportModal({ open, onClose, onImport }: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<ImportStep>('upload');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<number, SponsorFieldKey | ''>>({});
  const [importMode, setImportMode] = useState<'add' | 'merge'>('merge');
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);

  const resetState = () => {
    setStep('upload');
    setFileName('');
    setHeaders([]);
    setDataRows([]);
    setColumnMapping({});
    setImportMode('merge');
    setFileError('');
    setIsDragging(false);
    setImporting(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setFileError('');
    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv')) {
      setFileError('Please select a .csv file.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (parsed.length === 0) {
        setFileError('This CSV file appears to be empty.');
        return;
      }

      const headerRow = parsed[0];
      const bodyRows = parsed.slice(1);
      if (headerRow.every((h) => !h.trim())) {
        setFileError('The first row must contain column headers.');
        return;
      }
      if (bodyRows.length === 0) {
        setFileError('The CSV file has headers, but no data rows to import.');
        return;
      }

      setFileName(file.name);
      setHeaders(headerRow);
      setDataRows(bodyRows);
      setColumnMapping(autoMapCsvHeaders(headerRow));
      setStep('map');
    } catch {
      setFileError('Could not read the CSV file. Make sure it is saved as UTF-8 CSV.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const hasCompanyMapping = useMemo(
    () => Object.values(columnMapping).includes('companyName'),
    [columnMapping]
  );

  const validation = useMemo(
    () => validateAndTransformCsvRows(dataRows, columnMapping),
    [dataRows, columnMapping]
  );

  const handleConfirmImport = async () => {
    if (validation.validRows.length === 0) return;
    setImporting(true);
    setFileError('');

    try {
      await onImport(
        validation.validRows.map((r) => r.data),
        importMode
      );
      handleClose();
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to import records.');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/25 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2 id="csv-import-title" className="font-display text-base font-semibold text-[#171315]">
              Import sponsors from CSV
            </h2>
            <p className="text-xs text-[#73666B]">
              {step === 'upload' && 'Step 1 of 3 · Choose a CSV file'}
              {step === 'map' && `Step 2 of 3 · Map columns from ${fileName}`}
              {step === 'preview' && `Step 3 of 3 · Review ${dataRows.length} rows`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
            aria-label="Close CSV import"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {fileError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{fileError}</span>
            </div>
          )}

          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors ${
                  isDragging
                    ? 'border-[#B83268] bg-[#FDF0F5]'
                    : 'border-[#E6CFD9] bg-[#FAF6F8] hover:border-[#D9B8C6]'
                }`}
              >
                <Upload className="h-6 w-6 text-[#B83268]" aria-hidden="true" />
                <p className="mt-3 font-display text-sm font-semibold text-[#171315]">
                  Drop your CSV file here
                </p>
                <p className="mt-1 text-xs text-[#665B60]">
                  Supports quoted fields, DD/MM/YYYY or ISO dates, and ZAR amounts.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
                >
                  Choose CSV file
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-4 py-3 text-xs">
                <span className="text-[#473E42]">
                  Need a starting file with the exact WIM Sponsor Tracker headers?
                </span>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile('wim-sponsor-tracker-template.csv', generateCsvTemplate())
                  }
                  className="inline-flex items-center gap-1.5 font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download template
                </button>
              </div>
            </div>
          )}

          {step === 'map' && (
            <div className="space-y-5">
              {/* Import Mode */}
              <div>
                <p className="text-xs font-medium text-[#473E42]">Import mode</p>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      importMode === 'merge'
                        ? 'border-[#B83268] bg-[#FDF0F5]/70'
                        : 'border-[#EFE2E8] bg-[#FAF6F8] hover:border-[#D9B8C6]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      value="merge"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-[#171315]">
                        Merge by company name
                      </span>
                      <span className="mt-0.5 block text-xs text-[#665B60]">
                        Updates matching companies and adds new ones.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      importMode === 'add'
                        ? 'border-[#B83268] bg-[#FDF0F5]/70'
                        : 'border-[#EFE2E8] bg-[#FAF6F8] hover:border-[#D9B8C6]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      value="add"
                      checked={importMode === 'add'}
                      onChange={() => setImportMode('add')}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-[#171315]">
                        Add as new records
                      </span>
                      <span className="mt-0.5 block text-xs text-[#665B60]">
                        Appends every valid row as a new entry.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Column Mapping */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#171315]">Match CSV columns</h3>
                    <p className="text-xs text-[#73666B]">
                      Company name is required.
                    </p>
                  </div>
                  {!hasCompanyMapping && (
                    <span className="text-xs font-medium text-rose-700">
                      Map at least one column to &ldquo;Company name&rdquo;
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#F3E6EC] rounded-xl border border-[#EFE2E8]">
                  {headers.map((header, colIdx) => {
                    const sampleVal =
                      dataRows.find((r) => (r[colIdx] ?? '').trim() !== '')?.[colIdx] ?? '';
                    return (
                      <div
                        key={`${header}-${colIdx}`}
                        className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:grid-cols-12"
                      >
                        <div className="sm:col-span-6 min-w-0">
                          <p className="text-xs font-medium text-[#171315] truncate">
                            {header || `Column ${colIdx + 1}`}
                          </p>
                          <p className="text-[11px] text-[#85787E] truncate">
                            Sample: {sampleVal ? `"${sampleVal}"` : 'Empty'}
                          </p>
                        </div>

                        <div className="sm:col-span-6">
                          <select
                            aria-label={`Map CSV column ${header || colIdx + 1}`}
                            value={columnMapping[colIdx] ?? ''}
                            onChange={(e) =>
                              setColumnMapping((prev) => ({
                                ...prev,
                                [colIdx]: e.target.value as SponsorFieldKey | '',
                              }))
                            }
                            className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                          >
                            <option value="">Skip this column</option>
                            {SPONSOR_FIELDS.map((field) => (
                              <option key={field.key} value={field.key}>
                                {field.label}
                                {field.required ? ' *' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5">
                  <span className="text-xs text-[#665B60]">Ready to import</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#215E40] tabular-nums">
                    {validation.validRows.length}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5">
                  <span className="text-xs text-[#665B60]">Flagged invalid rows</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#B83268] tabular-nums">
                    {validation.invalidRows.length}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5">
                  <span className="text-xs text-[#665B60]">Empty rows skipped</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#171315] tabular-nums">
                    {validation.skippedEmptyCount}
                  </p>
                </div>
              </div>

              {/* Flagged Invalid Rows */}
              {validation.invalidRows.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {validation.invalidRows.length}{' '}
                      {validation.invalidRows.length === 1 ? 'row has' : 'rows have'} errors and
                      will be skipped
                    </span>
                  </div>
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs text-rose-800">
                    {validation.invalidRows.map((bad) => (
                      <li key={bad.rowNumber} className="rounded-lg bg-white px-3 py-2">
                        <span className="font-mono font-semibold">Row {bad.rowNumber}</span> (
                        {bad.companyPreview}): {bad.errors.join(' · ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Valid Rows Preview */}
              {validation.validRows.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#171315]">
                    <CheckCircle2 className="h-4 w-4 text-[#368C61]" aria-hidden="true" />
                    <span>
                      Preview ({Math.min(validation.validRows.length, 50)} of{' '}
                      {validation.validRows.length})
                    </span>
                  </div>

                  <div className="max-h-64 overflow-auto rounded-xl border border-[#EFE2E8]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-[#FAF6F8] text-[#665B60] border-b border-[#EFE2E8]">
                        <tr>
                          <th className="px-3 py-2.5">Row</th>
                          <th className="px-3 py-2.5">Company</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Event</th>
                          <th className="px-3 py-2.5">Follow-up</th>
                          <th className="px-3 py-2.5 text-right">Requested</th>
                          <th className="px-3 py-2.5 text-right">Confirmed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5EAF0]">
                        {validation.validRows.slice(0, 50).map(({ rowNumber, data }) => (
                          <tr key={rowNumber}>
                            <td className="px-3 py-2 font-mono text-[#85787E]">{rowNumber}</td>
                            <td className="px-3 py-2 font-medium text-[#171315]">
                              {data.companyName}
                            </td>
                            <td className="px-3 py-2">
                              <StatusBadge status={data.status} compact />
                            </td>
                            <td className="px-3 py-2 text-[#383034]">
                              {data.eventPurpose || '—'}
                            </td>
                            <td className="px-3 py-2 font-mono text-[#383034]">
                              {formatDisplayDate(data.nextFollowUpDate)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-[#171315]">
                              {formatZar(data.amountRequested)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium tabular-nums text-[#B83268]">
                              {formatZar(data.amountConfirmed)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-6 text-center text-xs text-[#665B60]">
                  No valid rows found with the current column mapping.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] px-6 py-4">
          <div>
            {step === 'map' && (
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
              >
                Choose different file
              </button>
            )}
            {step === 'preview' && (
              <button
                type="button"
                onClick={() => setStep('map')}
                className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
              >
                Back to mapping
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
            >
              Cancel
            </button>

            {step === 'map' && (
              <button
                type="button"
                disabled={!hasCompanyMapping}
                onClick={() => setStep('preview')}
                className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Preview & validate
              </button>
            )}

            {step === 'preview' && (
              <button
                type="button"
                disabled={validation.validRows.length === 0 || importing}
                onClick={handleConfirmImport}
                className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {importing
                  ? 'Importing...'
                  : `Import ${validation.validRows.length} ${
                      validation.validRows.length === 1 ? 'sponsor' : 'sponsors'
                    }`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
