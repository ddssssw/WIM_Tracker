import { DataSubjectRequest } from '../types/privacy';
import { getTodayIsoDate } from './formatters';

export function maskEmail(email?: string): string {
  const clean = (email ?? '').trim();
  if (!clean) return '—';
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  const visibleLocal = local.slice(0, Math.min(2, local.length));
  return `${visibleLocal}***@${domain}`;
}

export function maskPhone(phone?: string): string {
  const clean = (phone ?? '').trim();
  if (!clean) return '—';
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 4) return '••• ••••';
  const tail = clean.slice(-4);
  const prefix = clean.startsWith('+') ? clean.slice(0, 3) : '';
  return prefix ? `${prefix} •• ••• ${tail}` : `••• ••• ${tail}`;
}

export function computeDueDateIso(createdAtIso: string, days = 30): string {
  const parsed = new Date(createdAtIso);
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const due = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  const y = due.getUTCFullYear();
  const m = String(due.getUTCMonth() + 1).padStart(2, '0');
  const d = String(due.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isRequestOverdue(
  req: Pick<DataSubjectRequest, 'status' | 'dueDate'>,
  todayIso = getTodayIsoDate()
): boolean {
  if (req.status === 'Completed' || req.status === 'Declined') return false;
  if (!req.dueDate) return false;
  return req.dueDate < todayIso;
}

export function getDaysRemainingForRequest(
  dueDateIso: string,
  todayIso = getTodayIsoDate()
): number {
  const due = new Date(`${dueDateIso}T00:00:00Z`);
  const today = new Date(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(due.getTime()) || Number.isNaN(today.getTime())) return 0;
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function monthsBetween(isoOrYyyyMmDd: string, now = new Date()): number {
  if (!isoOrYyyyMmDd) return 0;
  const normalized =
    isoOrYyyyMmDd.length === 10 ? `${isoOrYyyyMmDd}T00:00:00Z` : isoOrYyyyMmDd;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return 0;
  const diffMs = now.getTime() - dt.getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 30.4375));
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
