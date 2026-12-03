import {
  PAYMENT_STAGES,
  PaymentStage,
  SPONSORSHIP_TIERS,
  SPONSOR_STATUSES,
  SponsorStatus,
  SponsorshipTier,
} from '../types/sponsor';

/**
 * Returns today's date in local YYYY-MM-DD format so follow-up reminders
 * match the user's local calendar day accurately.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date by a number of days (used for sample seed data).
 */
export function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addMonthsIso(baseIso: string, months: number): string {
  if (!baseIso) return '';
  const [y, m, d] = baseIso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1 + months, d);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type FollowUpUrgency = 'overdue' | 'due_today' | 'upcoming' | 'none';

/**
 * Determines whether a sponsor needs follow-up today or is overdue.
 */
export function getFollowUpUrgency(nextFollowUpDate: string, today: string = getTodayIsoDate()): FollowUpUrgency {
  if (!nextFollowUpDate) return 'none';
  if (nextFollowUpDate < today) return 'overdue';
  if (nextFollowUpDate === today) return 'due_today';
  return 'upcoming';
}

/**
 * Calculates whole days overdue (positive) or days remaining (negative).
 */
export function getDaysFromToday(isoDate: string, today: string = getTodayIsoDate()): number {
  if (!isoDate) return 0;
  const [y1, m1, d1] = isoDate.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  const target = Date.UTC(y1, m1 - 1, d1);
  const current = Date.UTC(y2, m2 - 1, d2);
  return Math.round((current - target) / (1000 * 60 * 60 * 24));
}

/**
 * Formats a numeric ZAR value cleanly (e.g. R 45,000 or R 45,000.50).
 */
export function formatZar(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasCents = Math.abs(safe % 1) > 0.001;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  });
  return `R ${formatted}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats YYYY-MM-DD as a compact, unambiguous date (e.g. "01 Dec 2026").
 */
export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${d} ${MONTH_NAMES[monthIdx]} ${y}`;
}

/**
 * Validates and normalizes common date formats to YYYY-MM-DD.
 * Supports YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, and ISO timestamps.
 */
export function parseFlexibleDate(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  // Strip time portion if ISO timestamp like 2026-11-15T10:30:00Z
  const dateOnly = trimmed.includes('T') ? trimmed.split('T')[0] : trimmed;

  let year = 0;
  let month = 0;
  let day = 0;

  // Pattern 1: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(dateOnly);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    // Pattern 2: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (South African standard)
    const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(dateOnly);
    if (dmyMatch) {
      day = Number(dmyMatch[1]);
      month = Number(dmyMatch[2]);
      year = Number(dmyMatch[3]);
    } else {
      return {
        valid: false,
        normalized: '',
        error: `Unrecognized date "${trimmed}" (use YYYY-MM-DD or DD/MM/YYYY)`,
      };
    }
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return {
      valid: false,
      normalized: '',
      error: `Invalid calendar date "${trimmed}"`,
    };
  }

  // Verify calendar validity (e.g. reject 2026-02-30)
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return {
      valid: false,
      normalized: '',
      error: `Calendar date does not exist "${trimmed}"`,
    };
  }

  const normalized = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { valid: true, normalized };
}

/**
 * Parses currency strings like "R 25,000", "25000.50", "ZAR 10 000" into numbers.
 */
export function parseCurrencyAmount(raw: string): { valid: boolean; value: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, value: 0 };
  }

  // Remove currency prefixes (R, ZAR), spaces, and thousands commas
  let cleaned = trimmed
    .replace(/^(ZAR|R)\s*/i, '')
    .replace(/\s+/g, '');

  // Handle comma as thousands separator vs decimal comma (e.g. "25,000" vs "25000,50")
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return {
      valid: false,
      value: 0,
      error: `Invalid amount "${trimmed}"`,
    };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return {
      valid: false,
      value: 0,
      error: `Amount must be zero or positive ("${trimmed}")`,
    };
  }

  return { valid: true, value: Math.round(num * 100) / 100 };
}

/**
 * Matches an arbitrary status string (case-insensitive) to a canonical SponsorStatus.
 */
export function parseSponsorStatus(raw: string): { valid: boolean; status: SponsorStatus; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, status: 'Not contacted' };
  }

  const normalized = trimmed.toLowerCase().replace(/[_-]+/g, ' ');
  const exact = SPONSOR_STATUSES.find((s) => s.toLowerCase() === normalized);
  if (exact) {
    return { valid: true, status: exact };
  }

  // Helpful common synonyms
  const synonyms: Record<string, SponsorStatus> = {
    'new': 'Not contacted',
    'pending': 'Awaiting reply',
    'waiting': 'Awaiting reply',
    'awaiting response': 'Awaiting reply',
    'negotiating': 'In discussion',
    'in progress': 'In discussion',
    'approved': 'Confirmed',
    'committed': 'Confirmed',
    'secured': 'Confirmed',
    'rejected': 'Declined',
    'no': 'Declined',
  };

  if (synonyms[normalized]) {
    return { valid: true, status: synonyms[normalized] };
  }

  return {
    valid: false,
    status: 'Not contacted',
    error: `Unknown status "${trimmed}"`,
  };
}

/**
 * Generates a compact unique ID without external dependencies.
 */
export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Matches a sponsorship tier string to a canonical SponsorshipTier.
 */
export function parseSponsorshipTier(raw: string): {
  valid: boolean;
  tier: SponsorshipTier;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, tier: 'None' };
  const normalized = trimmed.toLowerCase();
  const exact = SPONSORSHIP_TIERS.find((t) => t.toLowerCase() === normalized);
  if (exact) return { valid: true, tier: exact };
  if (normalized === 'in kind' || normalized === 'inkind') {
    return { valid: true, tier: 'In-kind' };
  }
  return { valid: true, tier: 'Custom' };
}

/**
 * Matches a payment/MOU stage string to a canonical PaymentStage.
 */
export function parsePaymentStage(raw: string): {
  valid: boolean;
  stage: PaymentStage;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, stage: 'Not applicable' };
  const normalized = trimmed.toLowerCase().replace(/[_-]+/g, ' ');
  const exact = PAYMENT_STAGES.find((s) => s.toLowerCase() === normalized);
  if (exact) return { valid: true, stage: exact };

  const synonyms: Record<string, PaymentStage> = {
    paid: 'Paid / Received',
    received: 'Paid / Received',
    settled: 'Paid / Received',
    eft: 'Paid / Received',
    invoiced: 'Invoice sent',
    invoice: 'Invoice sent',
    signed: 'MOU signed',
    mou: 'MOU pending',
    proposal: 'Proposal sent',
  };
  if (synonyms[normalized]) {
    return { valid: true, stage: synonyms[normalized] };
  }
  return {
    valid: false,
    stage: 'Not applicable',
    error: `Unknown payment stage "${trimmed}"`,
  };
}

/**
 * Checks whether an optional document URL starts with http:// or https://.
 */
export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
