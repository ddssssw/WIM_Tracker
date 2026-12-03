import { CommitteeRole } from './auth';

export const HELP_SECTION_IDS = [
  'getting-started',
  'tracking-sponsors',
  'managing-followups',
  'running-mentorship',
  'privacy-and-consent',
  'handover-guide',
  'common-questions',
] as const;

export type HelpSectionId = (typeof HELP_SECTION_IDS)[number];

export interface HelpSection {
  id: HelpSectionId;
  title: string;
  summary: string;
  body: string;
  roles: CommitteeRole[];
}

export interface CycleHelpContent {
  cycle: string;
  sections: HelpSection[];
  handoverNotes: string;
  updatedAt: string;
  updatedBy: string;
}

export interface OnboardingChecklistItem {
  id: string;
  title: string;
  description: string;
  route?: string;
}

export interface UserOnboardingProgress {
  uid: string;
  role: CommitteeRole;
  completedIds: string[];
  skippedForNow: boolean;
  dismissedOnce: boolean;
  updatedAt: string;
}

export const FEEDBACK_TYPES = ['Bug', 'Suggestion', 'Question', 'Other'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_STATUSES = ['New', 'In progress', 'Done', "Won't do"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/**
 * Intentionally contains ZERO personal identifying fields (no name, email, or student number).
 * `submitterUid` is stored strictly so participants can view their own submissions.
 */
export interface FeedbackSubmission {
  id: string;
  submitterUid?: string;
  type: FeedbackType;
  message: string;
  screenshotDataUrl?: string;
  screenshotFileName?: string;
  includeContext: boolean;
  pagePath?: string;
  userRole?: string;
  status: FeedbackStatus;
  assigneeName?: string;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
}
