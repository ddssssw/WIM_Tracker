/**
 * Office Diary types for the Chairperson's daily workspace notes,
 * meeting memos, fundraising strategy, and office tasks.
 */

export const DIARY_CATEGORIES = [
  'Daily note',
  'Call / Meeting',
  'To-do',
  'Strategy',
] as const;

export type DiaryCategory = (typeof DIARY_CATEGORIES)[number];

export interface DiaryEntry {
  id: string;
  date: string; // ISO YYYY-MM-DD
  title: string;
  content: string;
  category: DiaryCategory;
  pinned: boolean;
  completed: boolean; // Used for 'To-do' items
  sharedWithTeam: boolean; // False = private Chairperson office note
  authorUid: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export type DiaryEntryInput = Omit<DiaryEntry, 'id' | 'createdAt' | 'updatedAt'>;
