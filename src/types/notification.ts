import { UserRole } from './auth';

export const COMMITTEE_NOTIFICATION_TYPES = [
  'overdue_followups',
  'renewals_due',
  'applications_waiting',
  'flagged_checkins',
  'rematch_requests',
  'privacy_requests_due',
  'missing_documents',
  'reports_outstanding',
  'new_feedback',
] as const;

export const PARTICIPANT_NOTIFICATION_TYPES = [
  'checkin_due_soon',
  'checkin_overdue',
  'mentorship_lead_message',
] as const;

export const ALL_NOTIFICATION_TYPES = [
  ...COMMITTEE_NOTIFICATION_TYPES,
  ...PARTICIPANT_NOTIFICATION_TYPES,
] as const;

export type CommitteeNotificationType = (typeof COMMITTEE_NOTIFICATION_TYPES)[number];
export type ParticipantNotificationType = (typeof PARTICIPANT_NOTIFICATION_TYPES)[number];
export type NotificationType = (typeof ALL_NOTIFICATION_TYPES)[number];

export const DIGEST_FREQUENCIES = ['Immediate', 'Daily', 'Weekly'] as const;
export type DigestFrequency = (typeof DIGEST_FREQUENCIES)[number];

export interface NotificationChannelSetting {
  inApp: boolean;
  email: boolean;
}

export interface UserNotificationPreferences {
  uid: string;
  digestFrequency: DigestFrequency;
  channels: Record<NotificationType, NotificationChannelSetting>;
  updatedAt: string;
}

export interface EmailTemplateConfig {
  type: NotificationType;
  label: string;
  audience: 'Committee' | 'Mentor / Mentee';
  subject: string;
  body: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  targetRoute?: string;
  targetEntityId?: string;
  /** Role restriction for committee items or participant scoping */
  allowedRoles?: UserRole[];
  /** Specific recipient UID or email for direct participant messages / check-in alerts */
  recipientUid?: string;
  recipientEmail?: string;
  recipientName?: string;
  senderName?: string;
  isOptionalProgrammeEmail?: boolean;
  actionLabel?: string;
  metadata?: Record<string, string>;
}

export interface EmailDispatchPreview {
  toEmail: string;
  toName: string;
  subject: string;
  body: string;
  mailtoHref: string;
  consentAllowed: boolean;
  consentReason: string;
}

export type RenewalBucket =
  | 'due_30'
  | 'due_60'
  | 'due_90'
  | 'overdue'
  | 'lapsed';
