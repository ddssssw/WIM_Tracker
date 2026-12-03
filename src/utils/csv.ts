import { SPONSOR_FIELDS, Sponsor, SponsorFieldKey, SponsorInput } from '../types/sponsor';
import {
  isValidHttpUrl,
  parseCurrencyAmount,
  parseFlexibleDate,
  parsePaymentStage,
  parseSponsorStatus,
  parseSponsorshipTier,
} from './formatters';

/**
 * Escapes a single CSV field according to RFC 4180.
 */
function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a CSV string containing only the canonical header row.
 */
export function generateCsvTemplate(): string {
  return SPONSOR_FIELDS.map((field) => escapeCsvCell(field.csvHeader)).join(',') + '\r\n';
}

/**
 * Serializes all sponsors, core + fulfilment fields, additional contacts, and contact log history
 * to a downloadable CSV string.
 */
export function exportSponsorsToCsv(sponsors: Sponsor[], includeFollowUps = true): string {
  const fieldsToExport = includeFollowUps
    ? SPONSOR_FIELDS
    : SPONSOR_FIELDS.filter((field) => field.key !== 'nextFollowUpDate');

  const headers = [
    ...fieldsToExport.map((field) => escapeCsvCell(field.csvHeader)),
    escapeCsvCell('Additional contacts'),
    escapeCsvCell('Contact log history'),
  ].join(',');

  const rows = sponsors.map((sponsor) => {
    const coreCells = fieldsToExport.map((field) => {
      const val = sponsor[field.key];
      return escapeCsvCell(val ?? '');
    });

    const extraContacts = (sponsor.additionalContacts ?? [])
      .map((c) => {
        const meta = [c.role, c.email, c.phone].filter(Boolean).join(', ');
        return meta ? `${c.name} (${meta})` : c.name;
      })
      .join(' | ');

    const logHistory = (sponsor.contactLogs ?? [])
      .map((log) => {
        const tag = [log.channel, log.loggedByName].filter(Boolean).join(' · ');
        return tag
          ? `${log.date} [${tag}]: ${log.note}`
          : `${log.date}: ${log.note}`;
      })
      .join(' | ');

    return [...coreCells, escapeCsvCell(extraContacts), escapeCsvCell(logHistory)].join(',');
  });

  return [headers, ...rows].join('\r\n');
}

/**
 * Triggers a browser file download for generated CSV text.
 */
export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Detects whether the CSV uses comma or semicolon delimiter on the header line.
 */
function detectDelimiter(text: string): ',' | ';' {
  const firstLineEnd = text.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd);
  let commas = 0;
  let semis = 0;
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      if (ch === ';') semis += 1;
    }
  }

  return semis > commas && commas === 0 ? ';' : ',';
}

/**
 * RFC 4180 compliant CSV parser that safely handles:
 * - Commas (or semicolons) inside quoted fields
 * - Escaped double quotes ("")
 * - Newlines inside quoted fields
 * - UTF-8 BOM and CRLF / LF line endings
 */
export function parseCsvText(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeaderName(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[()_/-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Suggests an initial column mapping from CSV column indices to SponsorFieldKey.
 */
export function autoMapCsvHeaders(headers: string[]): Record<number, SponsorFieldKey | ''> {
  const mapping: Record<number, SponsorFieldKey | ''> = {};
  const assignedFields = new Set<SponsorFieldKey>();

  headers.forEach((rawHeader, colIdx) => {
    const normalized = normalizeHeaderName(rawHeader);
    if (!normalized) {
      mapping[colIdx] = '';
      return;
    }

    let matchedKey: SponsorFieldKey | '' = '';

    for (const field of SPONSOR_FIELDS) {
      if (assignedFields.has(field.key)) continue;

      const candidates = [
        field.csvHeader,
        field.label,
        field.key,
        ...field.aliases,
      ].map(normalizeHeaderName);

      if (candidates.includes(normalized)) {
        matchedKey = field.key;
        break;
      }
    }

    if (matchedKey) {
      assignedFields.add(matchedKey);
    }
    mapping[colIdx] = matchedKey;
  });

  return mapping;
}

export interface CsvInvalidRow {
  rowNumber: number;
  companyPreview: string;
  errors: string[];
  rawValues: string[];
}

export interface CsvValidationResult {
  validRows: Array<{ rowNumber: number; data: SponsorInput }>;
  invalidRows: CsvInvalidRow[];
  skippedEmptyCount: number;
}

/**
 * Validates and transforms parsed CSV data rows using the user's column mapping.
 * Skips empty rows and collects per-row errors instead of throwing on bad inputs.
 */
export function validateAndTransformCsvRows(
  dataRows: string[][],
  columnMapping: Record<number, SponsorFieldKey | ''>
): CsvValidationResult {
  const validRows: Array<{ rowNumber: number; data: SponsorInput }> = [];
  const invalidRows: CsvInvalidRow[] = [];
  let skippedEmptyCount = 0;

  const fieldToCol = new Map<SponsorFieldKey, number>();
  Object.entries(columnMapping).forEach(([colStr, fieldKey]) => {
    if (fieldKey && !fieldToCol.has(fieldKey)) {
      fieldToCol.set(fieldKey, Number(colStr));
    }
  });

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const isEmpty = row.every((cell) => !cell || !cell.trim());
    if (isEmpty) {
      skippedEmptyCount += 1;
      return;
    }

    const getValue = (key: SponsorFieldKey): string => {
      const colIdx = fieldToCol.get(key);
      if (colIdx === undefined) return '';
      return (row[colIdx] ?? '').trim();
    };

    const rowErrors: string[] = [];

    const companyName = getValue('companyName');
    if (!companyName) {
      rowErrors.push('Missing company name');
    }

    const email = getValue('email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      rowErrors.push(`Invalid email "${email}"`);
    }

    const statusResult = parseSponsorStatus(getValue('status'));
    if (!statusResult.valid && statusResult.error) {
      rowErrors.push(statusResult.error);
    }

    const firstContactResult = parseFlexibleDate(getValue('dateFirstContacted'));
    if (!firstContactResult.valid && firstContactResult.error) {
      rowErrors.push(`First contacted: ${firstContactResult.error}`);
    }

    const lastContactResult = parseFlexibleDate(getValue('dateLastContacted'));
    if (!lastContactResult.valid && lastContactResult.error) {
      rowErrors.push(`Last contacted: ${lastContactResult.error}`);
    }

    const followUpResult = parseFlexibleDate(getValue('nextFollowUpDate'));
    if (!followUpResult.valid && followUpResult.error) {
      rowErrors.push(`Next follow-up: ${followUpResult.error}`);
    }

    const confirmationResult = parseFlexibleDate(getValue('confirmationDate'));
    if (!confirmationResult.valid && confirmationResult.error) {
      rowErrors.push(`Confirmation date: ${confirmationResult.error}`);
    }

    const renewalResult = parseFlexibleDate(getValue('renewalDate'));
    if (!renewalResult.valid && renewalResult.error) {
      rowErrors.push(`Renewal date: ${renewalResult.error}`);
    }

    const requestedResult = parseCurrencyAmount(getValue('amountRequested'));
    if (!requestedResult.valid && requestedResult.error) {
      rowErrors.push(`Amount requested: ${requestedResult.error}`);
    }

    const confirmedResult = parseCurrencyAmount(getValue('amountConfirmed'));
    if (!confirmedResult.valid && confirmedResult.error) {
      rowErrors.push(`Amount confirmed: ${confirmedResult.error}`);
    }

    const tierResult = parseSponsorshipTier(getValue('sponsorshipTier'));
    const paymentResult = parsePaymentStage(getValue('paymentStage'));
    if (!paymentResult.valid && paymentResult.error) {
      rowErrors.push(`Payment stage: ${paymentResult.error}`);
    }

    const documentUrl = getValue('documentUrl');
    if (documentUrl && !isValidHttpUrl(documentUrl)) {
      rowErrors.push('Proposal / MOU link must start with https:// or http://');
    }

    if (rowErrors.length > 0) {
      invalidRows.push({
        rowNumber,
        companyPreview: companyName || row.find((c) => c.trim()) || '(Blank)',
        errors: rowErrors,
        rawValues: row,
      });
      return;
    }

    validRows.push({
      rowNumber,
      data: {
        companyName,
        contactPerson: getValue('contactPerson'),
        email,
        phone: getValue('phone'),
        status: statusResult.status,
        dateFirstContacted: firstContactResult.normalized,
        dateLastContacted: lastContactResult.normalized,
        nextFollowUpDate: followUpResult.normalized,
        confirmationDate: confirmationResult.normalized,
        renewalDate: renewalResult.normalized,
        amountRequested: requestedResult.value,
        amountConfirmed: confirmedResult.value,
        eventPurpose: getValue('eventPurpose'),
        assignedToName: getValue('assignedToName'),
        sponsorshipTier: tierResult.tier,
        paymentStage: paymentResult.stage,
        deliverables: getValue('deliverables'),
        documentUrl,
        notes: getValue('notes'),
      },
    });
  });

  return { validRows, invalidRows, skippedEmptyCount };
}
