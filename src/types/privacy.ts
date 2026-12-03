import { UserRole } from './auth';

export interface PrivacyNoticeConfig {
  version: string;
  text: string;
  contactName: string;
  contactEmail: string;
  contactDetails: string;
  lastUpdated: string;
  updatedBy: string;
}

export interface UserConsentRecord {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  noticeVersion: string;
  acceptedAt: string;
  programmeEmailsConsent: boolean;
  anonymisedReportsConsent: boolean;
  updatedAt: string;
}

export type DataSubjectRequestType = 'correction' | 'deletion';

export const DATA_SUBJECT_REQUEST_STATUSES = [
  'Open',
  'In progress',
  'Completed',
  'Declined',
] as const;

export type DataSubjectRequestStatus = (typeof DATA_SUBJECT_REQUEST_STATUSES)[number];

export interface DataSubjectRequestHistoryEntry {
  id: string;
  fromStatus?: DataSubjectRequestStatus;
  toStatus: DataSubjectRequestStatus;
  changedByUid: string;
  changedByName: string;
  changedAt: string;
  note: string;
}

export interface DataSubjectRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: UserRole;
  type: DataSubjectRequestType;
  details: string;
  createdAt: string;
  dueDate: string; // ISO date YYYY-MM-DD (30 days from createdAt)
  status: DataSubjectRequestStatus;
  handlerUid?: string;
  handlerName?: string;
  notes: string;
  statusHistory: DataSubjectRequestHistoryEntry[];
  updatedAt: string;
}

export interface RetentionSettings {
  unsuccessfulApplicationsMonths: number; // default 6
  endedPairingsMonths: number; // default 24 (2 years)
  inactiveSponsorsMonths: number; // default 36 (3 years)
}

export type PiiRevealTargetType =
  | 'sponsor'
  | 'mentorship_person'
  | 'mentorship_application'
  | 'sponsor_document'
  | 'feedback_submission';

export type AuditActionKind =
  | 'pii_reveal'
  | 'document_upload'
  | 'document_download'
  | 'document_delete'
  | 'feedback_submission';

export interface PiiRevealAuditEntry {
  id: string;
  eventType?: AuditActionKind;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  targetType: PiiRevealTargetType;
  targetId: string;
  targetLabel: string;
  fieldsRevealed: string[];
  details?: string;
  revealedAt: string;
}

export type RetentionCandidateKind =
  | 'unsuccessful_application'
  | 'ended_pairing'
  | 'inactive_sponsor'
  | 'archived_cycle_record';

export interface RetentionCandidate {
  id: string; // `${kind}:${entityId}`
  kind: RetentionCandidateKind;
  entityId: string;
  entityType: 'application' | 'pairing' | 'sponsor' | 'person';
  title: string;
  subtitle: string;
  cycle?: string;
  referenceDate: string;
  reason: string;
  alreadyAnonymised: boolean;
}
