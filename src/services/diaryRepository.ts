import { DiaryEntry, DiaryEntryInput } from '../types/diary';
import { generateId, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';

export interface DiaryRepository {
  subscribe(
    onData: (entries: DiaryEntry[]) => void,
    onError?: (error: Error) => void
  ): () => void;
  create(input: DiaryEntryInput): Promise<DiaryEntry>;
  update(id: string, updates: Partial<DiaryEntryInput>): Promise<DiaryEntry>;
  delete(id: string): Promise<void>;
}

const STORAGE_KEY = 'wim_sponsor_tracker_v1_diary';
const INIT_KEY = 'wim_sponsor_tracker_v1_diary_init';

function createStarterDiaryEntries(): DiaryEntry[] {
  const today = getTodayIsoDate();
  const nowIso = new Date().toISOString();

  return [
    {
      id: generateId('dry'),
      date: today,
      title: 'Weekly office priority: Close Gala Gold tier',
      content:
        'Follow up with Anglo American Platinum on the R75k Gala allocation and confirm Exxaro banking letter with Wits Finance before Friday.',
      category: 'To-do',
      pinned: true,
      completed: false,
      sharedWithTeam: false,
      authorUid: 'uid_wim_chairperson_admin',
      authorName: 'WIM Chairperson',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('dry'),
      date: shiftIsoDate(today, -2),
      title: 'Prospectus & Wits Section 18A note',
      content:
        'Keep the updated 2026 impact deck and Wits Student Governance confirmation letter attached on all first-time CSI outreach emails.',
      category: 'Strategy',
      pinned: false,
      completed: false,
      sharedWithTeam: true,
      authorUid: 'uid_wim_chairperson_admin',
      authorName: 'WIM Chairperson',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

class LocalStorageDiaryRepository implements DiaryRepository {
  private subscribers = new Set<(entries: DiaryEntry[]) => void>();

  private readRaw(): DiaryEntry[] {
    try {
      const initialized = window.localStorage.getItem(INIT_KEY);
      const raw = window.localStorage.getItem(STORAGE_KEY);

      if (!initialized && !raw) {
        const starter = createStarterDiaryEntries();
        this.writeRaw(starter);
        window.localStorage.setItem(INIT_KEY, 'true');
        return starter;
      }

      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeRaw(entries: DiaryEntry[]): void {
    const sorted = [...entries].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAt.localeCompare(a.createdAt);
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    window.localStorage.setItem(INIT_KEY, 'true');
    this.subscribers.forEach((cb) => cb(sorted));
  }

  subscribe(
    onData: (entries: DiaryEntry[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    this.subscribers.add(onData);
    try {
      onData(this.readRaw());
    } catch (err) {
      if (onError) {
        onError(err instanceof Error ? err : new Error('Failed to load diary entries.'));
      }
    }
    return () => {
      this.subscribers.delete(onData);
    };
  }

  async create(input: DiaryEntryInput): Promise<DiaryEntry> {
    const entries = this.readRaw();
    const now = new Date().toISOString();
    const created: DiaryEntry = {
      ...input,
      id: generateId('dry'),
      createdAt: now,
      updatedAt: now,
    };
    this.writeRaw([created, ...entries]);
    return created;
  }

  async update(id: string, updates: Partial<DiaryEntryInput>): Promise<DiaryEntry> {
    const entries = this.readRaw();
    const idx = entries.findIndex((e) => e.id === id);
    if (idx === -1) {
      throw new Error('Diary entry not found.');
    }
    const updated: DiaryEntry = {
      ...entries[idx],
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };
    const next = [...entries];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async delete(id: string): Promise<void> {
    const entries = this.readRaw();
    this.writeRaw(entries.filter((e) => e.id !== id));
  }
}

export const diaryRepository: DiaryRepository = new LocalStorageDiaryRepository();
