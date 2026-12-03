import { AuthUser } from '../types/auth';
import {
  FeedbackStatus,
  FeedbackSubmission,
  FeedbackType,
} from '../types/helpFeedback';
import { generateId, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';
import { notificationService } from './notificationService';
import { privacyRepository } from './privacyRepository';

const STORAGE_KEY = 'wim_feedback_submissions_v1';
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function buildSeedFeedback(): FeedbackSubmission[] {
  const today = getTodayIsoDate();
  return [
    {
      id: 'fb_sample_1',
      type: 'Suggestion',
      message:
        'Could the Mentor/Mentee check-in form show the recommended 30-day check-in interval right above the next check-in date picker?',
      includeContext: true,
      pagePath: '/portal/checkin',
      userRole: 'Mentee',
      status: 'New',
      createdAt: `${shiftIsoDate(today, -3)}T14:10:00.000Z`,
      updatedAt: `${shiftIsoDate(today, -3)}T14:10:00.000Z`,
    },
    {
      id: 'fb_sample_2',
      type: 'Question',
      message:
        'Where do Sponsorship Officers attach the mentorship cycle stats when preparing Gold tier impact summaries?',
      includeContext: true,
      pagePath: '/sponsors',
      userRole: 'Sponsorship Officer',
      status: 'In progress',
      assigneeName: 'WIM Chairperson',
      internalNotes:
        'Added toggle inside Sponsor Report Modal and documented under Help → How sponsors are tracked.',
      createdAt: `${shiftIsoDate(today, -7)}T10:30:00.000Z`,
      updatedAt: `${shiftIsoDate(today, -2)}T09:15:00.000Z`,
    },
  ];
}

function readStore(): FeedbackSubmission[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedFeedback();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackSubmission[]) : [];
  } catch {
    return [];
  }
}

function writeStore(items: FeedbackSubmission[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

class LocalFeedbackService {
  private listeners = new Set<() => void>();

  private notify(): void {
    this.listeners.forEach((cb) => cb());
    notificationService.notifyRefresh();
  }

  subscribeAll(
    actor: AuthUser,
    onChange: (items: FeedbackSubmission[]) => void
  ): () => void {
    // Strictly restricted to Chairperson
    if (!actor || actor.role !== 'Chairperson') {
      onChange([]);
      return () => {};
    }
    const emit = () => {
      const sorted = [...readStore()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      onChange(sorted);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  subscribeOwn(
    actor: AuthUser | null,
    onChange: (items: FeedbackSubmission[]) => void
  ): () => void {
    if (!actor) {
      onChange([]);
      return () => {};
    }
    const emit = () => {
      const own = readStore()
        .filter((item) => item.submitterUid === actor.uid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(own);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  getNewCount(actor: AuthUser | null): number {
    if (!actor || actor.role !== 'Chairperson') return 0;
    return readStore().filter((item) => item.status === 'New').length;
  }

  async readScreenshotFile(file: File): Promise<{ dataUrl: string; fileName: string }> {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error('Only PNG, JPG, or WebP screenshots are accepted.');
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      throw new Error('Screenshot must be 5 MB or smaller.');
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Unable to read screenshot file.'));
      reader.readAsDataURL(file);
    });
    return { dataUrl, fileName: file.name };
  }

  async submitFeedback(
    actor: AuthUser | null,
    input: {
      type: FeedbackType;
      message: string;
      screenshotDataUrl?: string;
      screenshotFileName?: string;
      includeContext: boolean;
      currentPath?: string;
      currentRole?: string;
    }
  ): Promise<FeedbackSubmission> {
    const cleanMessage = input.message.trim();
    if (!cleanMessage) {
      throw new Error('Please enter a short description or feedback message.');
    }

    const now = new Date().toISOString();
    // Intentionally store ZERO personal identifiers (no name, email, or student number)
    const entry: FeedbackSubmission = {
      id: generateId('fb'),
      submitterUid: actor?.uid,
      type: input.type,
      message: cleanMessage,
      screenshotDataUrl: input.screenshotDataUrl,
      screenshotFileName: input.screenshotFileName,
      includeContext: input.includeContext,
      pagePath: input.includeContext ? input.currentPath || '/' : undefined,
      userRole: input.includeContext
        ? input.currentRole || actor?.role || 'Public visitor'
        : undefined,
      status: 'New',
      createdAt: now,
      updatedAt: now,
    };

    const existing = readStore();
    writeStore([entry, ...existing]);

    await privacyRepository.logFeedbackAudit({
      feedbackId: entry.id,
      feedbackType: entry.type,
      pagePath: entry.pagePath,
      userRole: entry.userRole,
    });

    this.notify();
    return entry;
  }

  async updateFeedback(
    actor: AuthUser,
    id: string,
    updates: {
      status?: FeedbackStatus;
      assigneeName?: string;
      internalNotes?: string;
    }
  ): Promise<FeedbackSubmission> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can manage the Feedback inbox.');
    }
    const list = readStore();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('Feedback submission not found.');
    }

    const current = list[idx];
    const updated: FeedbackSubmission = {
      ...current,
      status: updates.status ?? current.status,
      assigneeName:
        updates.assigneeName !== undefined
          ? updates.assigneeName.trim()
          : current.assigneeName,
      internalNotes:
        updates.internalNotes !== undefined
          ? updates.internalNotes.trim()
          : current.internalNotes,
      updatedAt: new Date().toISOString(),
    };

    const next = [...list];
    next[idx] = updated;
    writeStore(next);
    this.notify();
    return updated;
  }

  exportFeedbackCsv(items: FeedbackSubmission[]): string {
    const rows: string[][] = [
      [
        'ID',
        'Created At',
        'Type',
        'Status',
        'Page Path',
        'User Role',
        'Assignee',
        'Message',
        'Internal Notes',
        'Has Screenshot',
      ],
    ];

    items.forEach((item) => {
      rows.push([
        item.id,
        item.createdAt,
        item.type,
        item.status,
        item.pagePath || '',
        item.userRole || '',
        item.assigneeName || '',
        item.message,
        item.internalNotes || '',
        item.screenshotDataUrl ? 'Yes' : 'No',
      ]);
    });

    return rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
  }
}

export const feedbackService = new LocalFeedbackService();
