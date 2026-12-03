import {
  MENTORSHIP_PAIRING_FIELDS,
  MENTORSHIP_PERSON_FIELDS,
  MentorshipApplication,
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPairingInput,
  MentorshipPerson,
  MentorshipPersonInput,
  PairingCsvFieldKey,
  PersonCsvFieldKey,
} from '../types/mentorship';
import { formatDisplayDate, parseFlexibleDate } from './formatters';
import {
  formatDateTimeDisplay,
  parseInterestsInput,
  parseMentorshipRole,
  parsePairingStatus,
  parsePersonStatus,
} from './mentorship';

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function normalizeHeaderName(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[()_/-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/* =========================================================
   PEOPLE CSV TEMPLATE, EXPORT & IMPORT
   ========================================================= */

export function generatePeopleCsvTemplate(): string {
  return MENTORSHIP_PERSON_FIELDS.map((f) => escapeCsvCell(f.csvHeader)).join(',') + '\r\n';
}

export function exportPeopleToCsv(
  people: MentorshipPerson[],
  canViewPersonalDetails: boolean
): string {
  const fields = canViewPersonalDetails
    ? MENTORSHIP_PERSON_FIELDS
    : MENTORSHIP_PERSON_FIELDS.filter(
        (f) => f.key !== 'email' && f.key !== 'phone' && f.key !== 'goals' && f.key !== 'notes'
      );

  const headers = fields.map((f) => escapeCsvCell(f.csvHeader)).join(',');
  const rows = people.map((person) =>
    fields
      .map((field) => {
        if (field.key === 'interests') {
          return escapeCsvCell(person.interests.join(', '));
        }
        return escapeCsvCell((person[field.key] as string | undefined) ?? '');
      })
      .join(',')
  );

  return [headers, ...rows].join('\r\n');
}

export function autoMapPeopleHeaders(headers: string[]): Record<number, PersonCsvFieldKey | ''> {
  const mapping: Record<number, PersonCsvFieldKey | ''> = {};
  const assigned = new Set<PersonCsvFieldKey>();

  headers.forEach((rawHeader, colIdx) => {
    const normalized = normalizeHeaderName(rawHeader);
    if (!normalized) {
      mapping[colIdx] = '';
      return;
    }

    let matched: PersonCsvFieldKey | '' = '';
    for (const field of MENTORSHIP_PERSON_FIELDS) {
      if (assigned.has(field.key)) continue;
      const candidates = [
        field.csvHeader,
        field.label,
        field.key,
        ...field.aliases,
      ].map(normalizeHeaderName);

      if (candidates.includes(normalized)) {
        matched = field.key;
        break;
      }
    }

    if (matched) assigned.add(matched);
    mapping[colIdx] = matched;
  });

  return mapping;
}

export interface MentorshipCsvInvalidRow {
  rowNumber: number;
  labelPreview: string;
  errors: string[];
}

export interface PeopleCsvValidationResult {
  validRows: Array<{ rowNumber: number; data: MentorshipPersonInput }>;
  invalidRows: MentorshipCsvInvalidRow[];
  skippedEmptyCount: number;
}

export function validateAndTransformPeopleRows(
  dataRows: string[][],
  columnMapping: Record<number, PersonCsvFieldKey | ''>,
  defaultCycle: string
): PeopleCsvValidationResult {
  const validRows: Array<{ rowNumber: number; data: MentorshipPersonInput }> = [];
  const invalidRows: MentorshipCsvInvalidRow[] = [];
  let skippedEmptyCount = 0;

  const fieldToCol = new Map<PersonCsvFieldKey, number>();
  Object.entries(columnMapping).forEach(([colStr, fieldKey]) => {
    if (fieldKey && !fieldToCol.has(fieldKey)) {
      fieldToCol.set(fieldKey, Number(colStr));
    }
  });

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    if (row.every((cell) => !cell || !cell.trim())) {
      skippedEmptyCount += 1;
      return;
    }

    const getValue = (key: PersonCsvFieldKey): string => {
      const colIdx = fieldToCol.get(key);
      if (colIdx === undefined) return '';
      return (row[colIdx] ?? '').trim();
    };

    const rowErrors: string[] = [];

    const fullName = getValue('fullName');
    if (!fullName) {
      rowErrors.push('Missing full name');
    }

    const roleResult = parseMentorshipRole(getValue('role'));
    if (!roleResult.valid && roleResult.error) {
      rowErrors.push(roleResult.error);
    }

    const email = getValue('email');
    if (!email) {
      rowErrors.push('Missing email address');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      rowErrors.push(`Invalid email "${email}"`);
    }

    const statusResult = parsePersonStatus(getValue('status'));
    if (!statusResult.valid && statusResult.error) {
      rowErrors.push(statusResult.error);
    }

    if (rowErrors.length > 0) {
      invalidRows.push({
        rowNumber,
        labelPreview: fullName || email || row.find((c) => c.trim()) || '(Blank)',
        errors: rowErrors,
      });
      return;
    }

    validRows.push({
      rowNumber,
      data: {
        fullName,
        role: roleResult.role,
        email,
        phone: getValue('phone'),
        yearOfStudy: getValue('yearOfStudy'),
        fieldDiscipline: getValue('fieldDiscipline'),
        interests: parseInterestsInput(getValue('interests')),
        availability: getValue('availability'),
        goals: getValue('goals'),
        status: statusResult.status,
        cycle: getValue('cycle') || defaultCycle,
        notes: getValue('notes'),
      },
    });
  });

  return { validRows, invalidRows, skippedEmptyCount };
}

/* =========================================================
   PAIRINGS CSV TEMPLATE, EXPORT (WITH CHECK-IN HISTORY) & IMPORT
   ========================================================= */

export function generatePairingsCsvTemplate(): string {
  return MENTORSHIP_PAIRING_FIELDS.map((f) => escapeCsvCell(f.csvHeader)).join(',') + '\r\n';
}

export function exportPairingsToCsv(
  pairings: MentorshipPairing[],
  people: MentorshipPerson[],
  checkIns: MentorshipCheckIn[],
  canViewPersonalDetails: boolean
): string {
  const peopleById = new Map(people.map((p) => [p.id, p]));

  const headers = [
    ...MENTORSHIP_PAIRING_FIELDS.map((f) => escapeCsvCell(f.csvHeader)),
    escapeCsvCell('Check-in count'),
    escapeCsvCell('Last check-in date'),
    escapeCsvCell('Flagged issue?'),
    escapeCsvCell('Check-in history'),
  ].join(',');

  const rows = pairings.map((pairing) => {
    const mentor = peopleById.get(pairing.mentorId);
    const mentorCell = mentor
      ? canViewPersonalDetails && mentor.email
        ? `${mentor.fullName} (${mentor.email})`
        : mentor.fullName
      : pairing.mentorId;

    const menteesCell = pairing.menteeIds
      .map((id) => {
        const m = peopleById.get(id);
        if (!m) return id;
        return canViewPersonalDetails && m.email ? `${m.fullName} (${m.email})` : m.fullName;
      })
      .join('; ');

    const pairingCheckIns = checkIns
      .filter((c) => c.pairingId === pairing.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const lastCheckInDate = pairingCheckIns[0]?.date ?? '';
    const hasFlagged = pairingCheckIns.some((c) => c.issueFlagged) ? 'Yes' : 'No';

    const historyText = pairingCheckIns
      .map((c) => {
        const flagTag = c.issueFlagged ? ' · ISSUE FLAGGED' : '';
        const nextTag = c.nextCheckInDate
          ? ` (Next: ${formatDisplayDate(c.nextCheckInDate)})`
          : '';
        return `${formatDisplayDate(c.date)} [${c.channel} · ${c.loggedBy}${flagTag}]: ${c.note}${nextTag}`;
      })
      .join(' | ');

    const coreCells = [
      escapeCsvCell(mentorCell),
      escapeCsvCell(menteesCell),
      escapeCsvCell(pairing.startDate),
      escapeCsvCell(pairing.endDate ?? ''),
      escapeCsvCell(pairing.status),
      escapeCsvCell(pairing.cycle),
      escapeCsvCell(pairing.notes ?? ''),
    ];

    return [
      ...coreCells,
      escapeCsvCell(pairingCheckIns.length),
      escapeCsvCell(lastCheckInDate),
      escapeCsvCell(hasFlagged),
      escapeCsvCell(historyText),
    ].join(',');
  });

  return [headers, ...rows].join('\r\n');
}

export function autoMapPairingsHeaders(
  headers: string[]
): Record<number, PairingCsvFieldKey | ''> {
  const mapping: Record<number, PairingCsvFieldKey | ''> = {};
  const assigned = new Set<PairingCsvFieldKey>();

  headers.forEach((rawHeader, colIdx) => {
    const normalized = normalizeHeaderName(rawHeader);
    if (!normalized) {
      mapping[colIdx] = '';
      return;
    }

    let matched: PairingCsvFieldKey | '' = '';
    for (const field of MENTORSHIP_PAIRING_FIELDS) {
      if (assigned.has(field.key)) continue;
      const candidates = [
        field.csvHeader,
        field.label,
        field.key,
        ...field.aliases,
      ].map(normalizeHeaderName);

      if (candidates.includes(normalized)) {
        matched = field.key;
        break;
      }
    }

    if (matched) assigned.add(matched);
    mapping[colIdx] = matched;
  });

  return mapping;
}

export interface PairingsCsvValidationResult {
  validRows: Array<{
    rowNumber: number;
    data: MentorshipPairingInput;
    mentorName: string;
    menteeNames: string[];
  }>;
  invalidRows: MentorshipCsvInvalidRow[];
  skippedEmptyCount: number;
}

function resolvePersonByToken(
  token: string,
  role: 'mentor' | 'mentee',
  people: MentorshipPerson[],
  cycle: string
): MentorshipPerson | null {
  const cleaned = token.trim();
  if (!cleaned) return null;

  // Support "Full Name (email@example.invalid)" exported format
  const parenMatch = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(cleaned);
  const namePart = parenMatch ? parenMatch[1].trim().toLowerCase() : cleaned.toLowerCase();
  const emailPart = parenMatch ? parenMatch[2].trim().toLowerCase() : cleaned.toLowerCase();

  const sameCycle = people.filter((p) => p.role === role && p.cycle === cycle);
  const pool = sameCycle.length > 0 ? sameCycle : people.filter((p) => p.role === role);

  return (
    pool.find(
      (p) =>
        p.id === cleaned ||
        (p.email && p.email.trim().toLowerCase() === emailPart) ||
        p.fullName.trim().toLowerCase() === namePart
    ) ?? null
  );
}

export function validateAndTransformPairingsRows(
  dataRows: string[][],
  columnMapping: Record<number, PairingCsvFieldKey | ''>,
  people: MentorshipPerson[],
  defaultCycle: string
): PairingsCsvValidationResult {
  const validRows: Array<{
    rowNumber: number;
    data: MentorshipPairingInput;
    mentorName: string;
    menteeNames: string[];
  }> = [];
  const invalidRows: MentorshipCsvInvalidRow[] = [];
  let skippedEmptyCount = 0;

  const fieldToCol = new Map<PairingCsvFieldKey, number>();
  Object.entries(columnMapping).forEach(([colStr, fieldKey]) => {
    if (fieldKey && !fieldToCol.has(fieldKey)) {
      fieldToCol.set(fieldKey, Number(colStr));
    }
  });

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    if (row.every((cell) => !cell || !cell.trim())) {
      skippedEmptyCount += 1;
      return;
    }

    const getValue = (key: PairingCsvFieldKey): string => {
      const colIdx = fieldToCol.get(key);
      if (colIdx === undefined) return '';
      return (row[colIdx] ?? '').trim();
    };

    const rowErrors: string[] = [];
    const cycle = getValue('cycle') || defaultCycle;
    const mentorRaw = getValue('mentor');
    const menteesRaw = getValue('mentees');

    const mentor = mentorRaw ? resolvePersonByToken(mentorRaw, 'mentor', people, cycle) : null;
    if (!mentorRaw) {
      rowErrors.push('Missing mentor');
    } else if (!mentor) {
      rowErrors.push(`Mentor "${mentorRaw}" not found in People (${cycle})`);
    }

    const menteeTokens = menteesRaw
      .split(/[;|,]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedMentees: MentorshipPerson[] = [];
    if (menteeTokens.length === 0) {
      rowErrors.push('Missing mentee(s)');
    } else {
      for (const token of menteeTokens) {
        const found = resolvePersonByToken(token, 'mentee', people, cycle);
        if (!found) {
          rowErrors.push(`Mentee "${token}" not found in People (${cycle})`);
        } else if (!resolvedMentees.some((m) => m.id === found.id)) {
          resolvedMentees.push(found);
        }
      }
    }

    const startRaw = getValue('startDate');
    const startResult = parseFlexibleDate(startRaw);
    if (!startRaw) {
      rowErrors.push('Missing start date');
    } else if (!startResult.valid && startResult.error) {
      rowErrors.push(`Start date: ${startResult.error}`);
    }

    const endResult = parseFlexibleDate(getValue('endDate'));
    if (!endResult.valid && endResult.error) {
      rowErrors.push(`End date: ${endResult.error}`);
    }

    const statusResult = parsePairingStatus(getValue('status'));
    if (!statusResult.valid && statusResult.error) {
      rowErrors.push(statusResult.error);
    }

    if (rowErrors.length > 0 || !mentor) {
      invalidRows.push({
        rowNumber,
        labelPreview: mentorRaw || menteesRaw || row.find((c) => c.trim()) || '(Blank)',
        errors: rowErrors,
      });
      return;
    }

    validRows.push({
      rowNumber,
      mentorName: mentor.fullName,
      menteeNames: resolvedMentees.map((m) => m.fullName),
      data: {
        mentorId: mentor.id,
        menteeIds: resolvedMentees.map((m) => m.id),
        startDate: startResult.normalized,
        endDate: endResult.normalized,
        status: statusResult.status,
        cycle,
        notes: getValue('notes'),
      },
    });
  });

  return { validRows, invalidRows, skippedEmptyCount };
}

/* =========================================================
   APPLICATIONS CSV EXPORT (WITH STATUS HISTORY)
   ========================================================= */

export function exportApplicationsToCsv(
  applications: MentorshipApplication[],
  canViewPersonalDetails: boolean
): string {
  const headers = [
    'Application ID',
    'Full name',
    'Role',
    'Status',
    'Cycle',
    'Programme / discipline',
    'Student number',
    'Year of study',
    'Mentor type',
    'Current year / employer & title',
    'Years experience',
    'Help areas',
    'Email',
    'Phone',
    'LinkedIn URL',
    'Preferred contact',
    'Comfortable any gender',
    'Availability',
    'Interests',
    'Goals / why mentor',
    'Code of Conduct version',
    'Code of Conduct accepted at',
    'Storage consent accepted at',
    'Reviewer checklist progress',
    'Last reviewed by',
    'Last reviewed at',
    'Reviewer notes',
    'Submitted at',
    'Status history',
  ].map(escapeCsvCell).join(',');

  const rows = applications.map((app) => {
    const checklistEntries = Object.values(app.checklist ?? {});
    const checkedCount = checklistEntries.filter(Boolean).length;
    const checklistProgress = `${checkedCount}/${checklistEntries.length || 0}`;

    const historyText = (app.statusHistory ?? [])
      .map((entry) => {
        const transition = entry.fromStatus
          ? `${entry.fromStatus} -> ${entry.toStatus}`
          : entry.toStatus;
        const notePart = entry.note ? ` (${entry.note})` : '';
        return `${formatDateTimeDisplay(entry.changedAt)} | ${transition} | ${entry.changedByName}${notePart}`;
      })
      .join(' ; ');

    const cells: Array<string | number | undefined> = [
      app.id,
      app.fullName,
      app.role,
      app.status,
      app.cycle,
      app.fieldDiscipline,
      canViewPersonalDetails ? app.studentNumber : '',
      app.yearOfStudy,
      app.mentorType ?? '',
      app.currentYearOrEmployerTitle ?? '',
      app.yearsOfExperience !== undefined ? app.yearsOfExperience : '',
      (app.helpAreas ?? []).join(', '),
      canViewPersonalDetails ? app.email : '',
      canViewPersonalDetails ? app.phone : '',
      canViewPersonalDetails ? app.linkedInUrl : '',
      app.preferredContactMethod ?? '',
      app.comfortableAnyGender === undefined
        ? ''
        : app.comfortableAnyGender
          ? 'Yes'
          : 'No',
      app.availability,
      app.interests.join(', '),
      canViewPersonalDetails ? (app.role === 'mentee' ? app.goals : app.whyMentor) : '',
      app.codeOfConductVersion,
      formatDateTimeDisplay(app.codeOfConductAcceptedAt),
      formatDateTimeDisplay(app.detailsStorageConsentAt),
      checklistProgress,
      app.lastReviewedByName ?? '',
      app.lastReviewedAt ? formatDateTimeDisplay(app.lastReviewedAt) : '',
      canViewPersonalDetails ? app.reviewerNotes : '',
      formatDateTimeDisplay(app.submittedAt),
      historyText,
    ];

    return cells.map(escapeCsvCell).join(',');
  });

  return [headers, ...rows].join('\r\n');
}

