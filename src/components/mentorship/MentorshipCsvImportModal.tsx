import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload, X } from 'lucide-react';
import {
  MENTORSHIP_PAIRING_FIELDS,
  MENTORSHIP_PERSON_FIELDS,
  MentorshipPairingInput,
  MentorshipPerson,
  MentorshipPersonInput,
  PairingCsvFieldKey,
  PersonCsvFieldKey,
} from '../../types/mentorship';
import { downloadCsvFile, parseCsvText } from '../../utils/csv';
import { formatDisplayDate } from '../../utils/formatters';
import {
  autoMapPairingsHeaders,
  autoMapPeopleHeaders,
  generatePairingsCsvTemplate,
  generatePeopleCsvTemplate,
  validateAndTransformPairingsRows,
  validateAndTransformPeopleRows,
} from '../../utils/mentorshipCsv';

type ImportKind = 'people' | 'pairings';
type ImportStep = 'upload' | 'map' | 'preview';

interface MentorshipCsvImportModalProps {
  open: boolean;
  kind: ImportKind;
  activeCycle: string;
  people: MentorshipPerson[];
  onClose: () => void;
  onImportPeople: (
    records: MentorshipPersonInput[],
    mode: 'add' | 'merge'
  ) => Promise<{ added: number; updated: number }>;
  onImportPairings: (
    records: MentorshipPairingInput[],
    mode: 'add' | 'merge'
  ) => Promise<{ added: number; updated: number }>;
}

export function MentorshipCsvImportModal({
  open,
  kind,
  activeCycle,
  people,
  onClose,
  onImportPeople,
  onImportPairings,
}: MentorshipCsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<ImportStep>('upload');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [peopleMapping, setPeopleMapping] = useState<Record<number, PersonCsvFieldKey | ''>>({});
  const [pairingsMapping, setPairingsMapping] = useState<Record<number, PairingCsvFieldKey | ''>>({});
  const [importMode, setImportMode] = useState<'add' | 'merge'>('merge');
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);

  const resetState = () => {
    setStep('upload');
    setFileName('');
    setHeaders([]);
    setDataRows([]);
    setPeopleMapping({});
    setPairingsMapping({});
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
      if (kind === 'people') {
        setPeopleMapping(autoMapPeopleHeaders(headerRow));
      } else {
        setPairingsMapping(autoMapPairingsHeaders(headerRow));
      }
      setStep('map');
    } catch {
      setFileError('Could not read the CSV file. Make sure it is saved as UTF-8 CSV.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const hasRequiredMapping = useMemo(() => {
    if (kind === 'people') {
      const vals = Object.values(peopleMapping);
      return vals.includes('fullName') && vals.includes('role') && vals.includes('email');
    }
    const vals = Object.values(pairingsMapping);
    return vals.includes('mentor') && vals.includes('mentees') && vals.includes('startDate');
  }, [kind, peopleMapping, pairingsMapping]);

  const peopleValidation = useMemo(
    () =>
      kind === 'people'
        ? validateAndTransformPeopleRows(dataRows, peopleMapping, activeCycle)
        : { validRows: [], invalidRows: [], skippedEmptyCount: 0 },
    [kind, dataRows, peopleMapping, activeCycle]
  );

  const pairingsValidation = useMemo(
    () =>
      kind === 'pairings'
        ? validateAndTransformPairingsRows(dataRows, pairingsMapping, people, activeCycle)
        : { validRows: [], invalidRows: [], skippedEmptyCount: 0 },
    [kind, dataRows, pairingsMapping, people, activeCycle]
  );

  const activeValidation = kind === 'people' ? peopleValidation : pairingsValidation;

  const handleConfirmImport = async () => {
    if (activeValidation.validRows.length === 0) return;
    setImporting(true);
    setFileError('');

    try {
      if (kind === 'people') {
        await onImportPeople(
          peopleValidation.validRows.map((r) => r.data),
          importMode
        );
      } else {
        await onImportPairings(
          pairingsValidation.validRows.map((r) => r.data),
          importMode
        );
      }
      handleClose();
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to import records.');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  const entityLabel = kind === 'people' ? 'people' : 'pairings';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/25 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mentorship-csv-import-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl border border-white bg-white/95 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.2)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F3E6EC] px-6 py-4.5">
          <div>
            <h2
              id="mentorship-csv-import-title"
              className="font-display text-base font-semibold text-[#171315]"
            >
              Import mentorship {entityLabel} from CSV
            </h2>
            <p className="text-xs text-[#73666B]">
              {step === 'upload' && `Step 1 of 3 · Choose a CSV file (${activeCycle})`}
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
                  Drop your {entityLabel} CSV file here
                </p>
                <p className="mt-1 text-xs text-[#665B60]">
                  {kind === 'people'
                    ? 'Supports comma-separated interests, South African phone numbers, and cycle tags.'
                    : 'Matches mentors and mentees by full name or email in the selected cycle.'}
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
                  Need a starting file with the exact Mentorship {entityLabel} headers?
                </span>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      kind === 'people'
                        ? 'wim-mentorship-people-template.csv'
                        : 'wim-mentorship-pairings-template.csv',
                      kind === 'people'
                        ? generatePeopleCsvTemplate()
                        : generatePairingsCsvTemplate()
                    )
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
                      name="mentorshipImportMode"
                      value="merge"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-[#171315]">
                        {kind === 'people'
                          ? 'Merge by email or full name'
                          : 'Merge by mentor & cycle'}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#665B60]">
                        {kind === 'people'
                          ? 'Updates existing participants in the cycle and adds new ones.'
                          : 'Merges mentees into matching mentor pairings and adds new ones.'}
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
                      name="mentorshipImportMode"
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
                      {kind === 'people'
                        ? 'Full name, Role (mentor/mentee), and Email are required.'
                        : 'Mentor, Mentees, and Start date are required.'}
                    </p>
                  </div>
                  {!hasRequiredMapping && (
                    <span className="text-xs font-medium text-rose-700">
                      Map all required (*) fields to continue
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
                          {kind === 'people' ? (
                            <select
                              aria-label={`Map CSV column ${header || colIdx + 1}`}
                              value={peopleMapping[colIdx] ?? ''}
                              onChange={(e) =>
                                setPeopleMapping((prev) => ({
                                  ...prev,
                                  [colIdx]: e.target.value as PersonCsvFieldKey | '',
                                }))
                              }
                              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                            >
                              <option value="">Skip this column</option>
                              {MENTORSHIP_PERSON_FIELDS.map((field) => (
                                <option key={field.key} value={field.key}>
                                  {field.label}
                                  {field.required ? ' *' : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <select
                              aria-label={`Map CSV column ${header || colIdx + 1}`}
                              value={pairingsMapping[colIdx] ?? ''}
                              onChange={(e) =>
                                setPairingsMapping((prev) => ({
                                  ...prev,
                                  [colIdx]: e.target.value as PairingCsvFieldKey | '',
                                }))
                              }
                              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
                            >
                              <option value="">Skip this column</option>
                              {MENTORSHIP_PAIRING_FIELDS.map((field) => (
                                <option key={field.key} value={field.key}>
                                  {field.label}
                                  {field.required ? ' *' : ''}
                                </option>
                              ))}
                            </select>
                          )}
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
                    {activeValidation.validRows.length}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5">
                  <span className="text-xs text-[#665B60]">Flagged invalid rows</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#B83268] tabular-nums">
                    {activeValidation.invalidRows.length}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5">
                  <span className="text-xs text-[#665B60]">Empty rows skipped</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#171315] tabular-nums">
                    {activeValidation.skippedEmptyCount}
                  </p>
                </div>
              </div>

              {/* Flagged Invalid Rows */}
              {activeValidation.invalidRows.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {activeValidation.invalidRows.length}{' '}
                      {activeValidation.invalidRows.length === 1 ? 'row has' : 'rows have'} errors
                      and will be skipped
                    </span>
                  </div>
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs text-rose-800">
                    {activeValidation.invalidRows.map((bad) => (
                      <li key={bad.rowNumber} className="rounded-lg bg-white px-3 py-2">
                        <span className="font-mono font-semibold">Row {bad.rowNumber}</span> (
                        {bad.labelPreview}): {bad.errors.join(' · ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Valid Rows Preview */}
              {activeValidation.validRows.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#171315]">
                    <CheckCircle2 className="h-4 w-4 text-[#368C61]" aria-hidden="true" />
                    <span>
                      Preview ({Math.min(activeValidation.validRows.length, 50)} of{' '}
                      {activeValidation.validRows.length})
                    </span>
                  </div>

                  <div className="max-h-64 overflow-auto rounded-xl border border-[#EFE2E8]">
                    {kind === 'people' ? (
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="sticky top-0 bg-[#FAF6F8] text-[#665B60] border-b border-[#EFE2E8]">
                          <tr>
                            <th className="px-3 py-2.5">Row</th>
                            <th className="px-3 py-2.5">Full name</th>
                            <th className="px-3 py-2.5">Role</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Field</th>
                            <th className="px-3 py-2.5">Cycle</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5EAF0]">
                          {peopleValidation.validRows.slice(0, 50).map(({ rowNumber, data }) => (
                            <tr key={rowNumber}>
                              <td className="px-3 py-2 font-mono text-[#85787E]">{rowNumber}</td>
                              <td className="px-3 py-2 font-medium text-[#171315]">
                                {data.fullName}
                              </td>
                              <td className="px-3 py-2 capitalize text-[#383034]">{data.role}</td>
                              <td className="px-3 py-2 capitalize text-[#383034]">{data.status}</td>
                              <td className="px-3 py-2 text-[#383034]">
                                {data.fieldDiscipline || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono text-[#383034]">{data.cycle}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="sticky top-0 bg-[#FAF6F8] text-[#665B60] border-b border-[#EFE2E8]">
                          <tr>
                            <th className="px-3 py-2.5">Row</th>
                            <th className="px-3 py-2.5">Mentor</th>
                            <th className="px-3 py-2.5">Mentees</th>
                            <th className="px-3 py-2.5">Start date</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Cycle</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5EAF0]">
                          {pairingsValidation.validRows
                            .slice(0, 50)
                            .map(({ rowNumber, data, mentorName, menteeNames }) => (
                              <tr key={rowNumber}>
                                <td className="px-3 py-2 font-mono text-[#85787E]">{rowNumber}</td>
                                <td className="px-3 py-2 font-medium text-[#171315]">
                                  {mentorName}
                                </td>
                                <td className="px-3 py-2 text-[#383034]">
                                  {menteeNames.join(', ')}
                                </td>
                                <td className="px-3 py-2 font-mono text-[#383034]">
                                  {formatDisplayDate(data.startDate)}
                                </td>
                                <td className="px-3 py-2 capitalize text-[#383034]">
                                  {data.status}
                                </td>
                                <td className="px-3 py-2 font-mono text-[#383034]">{data.cycle}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    )}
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
                disabled={!hasRequiredMapping}
                onClick={() => setStep('preview')}
                className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Preview & validate
              </button>
            )}

            {step === 'preview' && (
              <button
                type="button"
                disabled={activeValidation.validRows.length === 0 || importing}
                onClick={handleConfirmImport}
                className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {importing
                  ? 'Importing...'
                  : `Import ${activeValidation.validRows.length} ${
                      activeValidation.validRows.length === 1 ? 'record' : 'records'
                    }`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
