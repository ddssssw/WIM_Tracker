import { UserRole } from './auth';

export const MENTORSHIP_ROLES = ['mentor', 'mentee'] as const;
export type MentorshipRole = (typeof MENTORSHIP_ROLES)[number];

export const PERSON_STATUSES = ['applied', 'active', 'unmatched', 'withdrawn'] as const;
export type MentorshipPersonStatus = (typeof PERSON_STATUSES)[number];

export const APPLICATION_STATUSES = [
  'Applied',
  'Under review',
  'Interview needed',
  'Approved',
  'Rejected',
  'Waitlisted',
] as const;
export type MentorshipApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const MENTOR_TYPES = [
  'senior student',
  'postgraduate',
  'alumni',
  'industry professional',
] as const;
export type MentorType = (typeof MENTOR_TYPES)[number];

export const PREFERRED_CONTACT_METHODS = ['Email', 'WhatsApp', 'Phone call'] as const;
export type PreferredContactMethod = (typeof PREFERRED_CONTACT_METHODS)[number];

export const MENTOR_HELP_AREAS = [
  'academics',
  'vac work',
  'CVs',
  'career paths',
  'other',
] as const;
export type MentorHelpArea = (typeof MENTOR_HELP_AREAS)[number];

export const PAIRING_STATUSES = ['active', 'paused', 'ended'] as const;
export type PairingStatus = (typeof PAIRING_STATUSES)[number];

export const PAIRING_OUTCOMES = [
  're-matched',
  'ended by agreement',
  'ended',
  'withdrawn',
] as const;
export type PairingOutcome = (typeof PAIRING_OUTCOMES)[number];

export const RE_MATCH_REASONS = [
  'schedule conflict',
  'communication issue',
  'goals mismatch',
  'personal reasons',
  'other',
] as const;
export type ReMatchReason = (typeof RE_MATCH_REASONS)[number];

export type ReMatchRequestStatus = 'Open' | 'Paused' | 'Resolved';

export const CHECKIN_CHANNELS = ['in person', 'call', 'WhatsApp', 'other'] as const;
export type CheckInChannel = (typeof CHECKIN_CHANNELS)[number];

export const DEFAULT_MENTORSHIP_CYCLES = ['2026/27', '2025/26', '2024/25'] as const;

export interface MentorshipPerson {
  id: string;
  fullName: string;
  role: MentorshipRole;
  email: string;
  phone?: string;
  yearOfStudy: string;
  fieldDiscipline: string;
  interests: string[];
  availability: string;
  goals: string;
  status: MentorshipPersonStatus;
  approvalStatus?: MentorshipApplicationStatus;
  applicationId?: string;
  studentNumber?: string;
  mentorType?: MentorType;
  linkedInUrl?: string;
  yearsOfExperience?: number;
  cycle: string;
  notes: string;
  privacyNoticeVersion?: string;
  programmeEmailsConsent?: boolean;
  anonymisedReportsConsent?: boolean;
  anonymised?: boolean;
  anonymisedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type MentorshipPersonInput = Omit<MentorshipPerson, 'id' | 'createdAt' | 'updatedAt'>;

export interface ApplicationReviewerChecklist {
  // Mentee reviewer checklist
  confirmedWitsStudent?: boolean;
  answersComplete?: boolean;
  // Mentor reviewer checklist
  eligibilityCriteriaMet?: boolean;
  linkedInOrReferenceChecked?: boolean;
  introCallDone?: boolean;
  // Shared
  codeOfConductAccepted?: boolean;
}

export interface ApplicationStatusHistoryEntry {
  id: string;
  fromStatus?: MentorshipApplicationStatus;
  toStatus: MentorshipApplicationStatus;
  changedByUid: string;
  changedByName: string;
  changedAt: string;
  note?: string;
}

export interface MentorshipApplication {
  id: string;
  personId: string;
  role: MentorshipRole;
  cycle: string;
  status: MentorshipApplicationStatus;
  fullName: string;
  email: string;
  phone?: string;
  availability: string;
  // Mentee fields
  studentNumber?: string;
  yearOfStudy?: string;
  fieldDiscipline?: string;
  interests: string[];
  goals?: string;
  preferredContactMethod?: PreferredContactMethod;
  comfortableAnyGender?: boolean;
  // Mentor fields
  mentorType?: MentorType;
  currentYearOrEmployerTitle?: string;
  linkedInUrl?: string;
  yearsOfExperience?: number;
  helpAreas?: MentorHelpArea[];
  otherHelpArea?: string;
  whyMentor?: string;
  // Code of conduct & consent audit
  codeOfConductAccepted: boolean;
  codeOfConductVersion: string;
  codeOfConductAcceptedAt: string;
  detailsStorageConsentAccepted: boolean;
  detailsStorageConsentAt: string;
  privacyNoticeVersion?: string;
  programmeEmailsConsent?: boolean;
  anonymisedReportsConsent?: boolean;
  anonymised?: boolean;
  anonymisedAt?: string;
  // Review workflow
  checklist: ApplicationReviewerChecklist;
  reviewerNotes: string;
  lastReviewedByUid?: string;
  lastReviewedByName?: string;
  lastReviewedAt?: string;
  statusHistory: ApplicationStatusHistoryEntry[];
  submittedAt: string;
  updatedAt: string;
}

export interface PublicApplicationSubmitInput {
  role: MentorshipRole;
  cycle?: string;
  fullName: string;
  email: string;
  phone?: string;
  availability: string;
  // Mentee fields
  studentNumber?: string;
  yearOfStudy?: string;
  fieldDiscipline?: string;
  interests: string[];
  goals?: string;
  preferredContactMethod?: PreferredContactMethod;
  comfortableAnyGender?: boolean;
  // Mentor fields
  mentorType?: MentorType;
  currentYearOrEmployerTitle?: string;
  linkedInUrl?: string;
  yearsOfExperience?: number;
  helpAreas?: MentorHelpArea[];
  otherHelpArea?: string;
  whyMentor?: string;
  // Consent
  codeOfConductAccepted: boolean;
  detailsStorageConsentAccepted: boolean;
  privacyNoticeVersion?: string;
  programmeEmailsConsent?: boolean;
  anonymisedReportsConsent?: boolean;
}

export interface PublicApplicationReceipt {
  applicationId: string;
  personId: string;
  fullName: string;
  role: MentorshipRole;
  cycle: string;
  codeOfConductVersion: string;
  codeOfConductAcceptedAt: string;
  submittedAt: string;
}

export interface MentorshipEligibilitySettings {
  minStudentMentorYear: number;
  minIndustryMentorYearsExperience: number;
  minCheckInsPerTerm: number;
}

export interface MentorshipCodeOfConduct {
  version: string;
  text: string;
  updatedAt: string;
  updatedBy: string;
}

export interface MentorshipPairing {
  id: string;
  mentorId: string;
  menteeIds: string[];
  startDate: string;
  endDate?: string;
  status: PairingStatus;
  outcome?: PairingOutcome;
  replacesPairingId?: string;
  replacedByPairingId?: string;
  cycle: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type MentorshipPairingInput = Omit<MentorshipPairing, 'id' | 'createdAt' | 'updatedAt'>;

export interface ReMatchRequest {
  id: string;
  cycle: string;
  pairingId: string;
  requesterUid: string;
  requesterPersonId?: string;
  requesterName: string;
  requesterRole: 'Mentor' | 'Mentee' | 'Mentorship Lead' | 'Chairperson';
  reason: ReMatchReason;
  privateNote?: string;
  status: ReMatchRequestStatus;
  resolutionOutcome?: PairingOutcome;
  replacementPairingId?: string;
  handledByName?: string;
  handledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MentorshipSurveyRatings {
  overallSatisfaction: 1 | 2 | 3 | 4 | 5;
  mentorSupport: 1 | 2 | 3 | 4 | 5;
  communication: 1 | 2 | 3 | 4 | 5;
  goalsProgress: 1 | 2 | 3 | 4 | 5;
}

export interface MentorshipSurveyResponse {
  id: string;
  cycle: string;
  responderPersonId: string;
  responderUid?: string;
  role: MentorshipRole;
  ratings: MentorshipSurveyRatings;
  quote?: string;
  consentToQuote: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MentorshipSurveySummary {
  cycle: string;
  responseCount: number;
  averageOverall: number;
  averageSupport: number;
  averageCommunication: number;
  averageGoalsProgress: number;
  overallAverage: number;
}

export interface MentorshipCheckIn {
  id: string;
  pairingId: string;
  date: string;
  loggedBy: string;
  loggedByUid?: string;
  loggedByRole?: UserRole;
  channel: CheckInChannel;
  rating?: 1 | 2 | 3 | 4 | 5;
  note: string;
  issueFlagged: boolean;
  nextCheckInDate: string;
  createdAt: string;
  updatedAt: string;
}

export type MentorshipCheckInInput = Omit<MentorshipCheckIn, 'id' | 'createdAt' | 'updatedAt'>;

export interface MentorshipSettings {
  cycles: string[];
  archivedCycles: string[];
  activeCycle: string;
  maxMenteesPerMentor: number;
  overdueDaysThreshold: number;
  eligibility: MentorshipEligibilitySettings;
  codeOfConduct: MentorshipCodeOfConduct;
}

/**
 * Projection of a pairing partner exposed strictly to the paired Mentor or Mentee.
 * Never includes private committee notes or unrelated participants.
 */
export interface ScopedPortalPartner {
  id: string;
  fullName: string;
  role: MentorshipRole;
  email: string;
  phone?: string;
  yearOfStudy: string;
  fieldDiscipline: string;
  availability: string;
}

export interface ScopedPortalData {
  person: MentorshipPerson | null;
  pairing: MentorshipPairing | null;
  partners: ScopedPortalPartner[];
  checkIns: MentorshipCheckIn[];
  previousLinkedPairings: MentorshipPairing[];
  ownReMatchRequests: ReMatchRequest[];
  ownSurveys: MentorshipSurveyResponse[];
  settings: MentorshipSettings;
}

export interface OwnProfileUpdateInput {
  fullName: string;
  email: string;
  phone: string;
  interests: string[];
  availability: string;
  goals: string;
}

export type PersonCsvFieldKey =
  | 'fullName'
  | 'role'
  | 'email'
  | 'phone'
  | 'yearOfStudy'
  | 'fieldDiscipline'
  | 'interests'
  | 'availability'
  | 'goals'
  | 'status'
  | 'cycle'
  | 'notes';

export interface MentorshipFieldMeta<T extends string> {
  key: T;
  label: string;
  csvHeader: string;
  required?: boolean;
  aliases: string[];
}

export const MENTORSHIP_PERSON_FIELDS: MentorshipFieldMeta<PersonCsvFieldKey>[] = [
  {
    key: 'fullName',
    label: 'Full name',
    csvHeader: 'Full name',
    required: true,
    aliases: ['name', 'full_name', 'fullname', 'person', 'participant'],
  },
  {
    key: 'role',
    label: 'Role (mentor / mentee)',
    csvHeader: 'Role',
    required: true,
    aliases: ['type', 'mentorship_role', 'participant_role'],
  },
  {
    key: 'email',
    label: 'Email',
    csvHeader: 'Email',
    required: true,
    aliases: ['email_address', 'e-mail', 'mail'],
  },
  {
    key: 'phone',
    label: 'Phone (optional)',
    csvHeader: 'Phone',
    aliases: ['mobile', 'cell', 'whatsapp', 'telephone', 'contact_number'],
  },
  {
    key: 'yearOfStudy',
    label: 'Year of study / career stage',
    csvHeader: 'Year of study',
    aliases: ['year', 'study_year', 'academic_year', 'level'],
  },
  {
    key: 'fieldDiscipline',
    label: 'Field / discipline',
    csvHeader: 'Field / discipline',
    aliases: ['field', 'discipline', 'department', 'stream', 'specialisation'],
  },
  {
    key: 'interests',
    label: 'Interests (comma-separated)',
    csvHeader: 'Interests',
    aliases: ['topics', 'focus_areas', 'skills', 'areas_of_interest'],
  },
  {
    key: 'availability',
    label: 'Availability',
    csvHeader: 'Availability',
    aliases: ['schedule', 'preferred_time', 'cadence'],
  },
  {
    key: 'goals',
    label: 'Goals',
    csvHeader: 'Goals',
    aliases: ['objectives', 'mentorship_goals', 'aims'],
  },
  {
    key: 'status',
    label: 'Status',
    csvHeader: 'Status',
    aliases: ['state', 'matching_status'],
  },
  {
    key: 'cycle',
    label: 'Cycle',
    csvHeader: 'Cycle',
    aliases: ['programme_year', 'year_cycle', 'cohort'],
  },
  {
    key: 'notes',
    label: 'Notes',
    csvHeader: 'Notes',
    aliases: ['comments', 'remarks'],
  },
];

export type PairingCsvFieldKey =
  | 'mentor'
  | 'mentees'
  | 'startDate'
  | 'endDate'
  | 'status'
  | 'cycle'
  | 'notes';

export const MENTORSHIP_PAIRING_FIELDS: MentorshipFieldMeta<PairingCsvFieldKey>[] = [
  {
    key: 'mentor',
    label: 'Mentor (name or email)',
    csvHeader: 'Mentor',
    required: true,
    aliases: ['mentor_name', 'mentor_email', 'mentor_id'],
  },
  {
    key: 'mentees',
    label: 'Mentees (names or emails, semicolon/comma separated)',
    csvHeader: 'Mentees',
    required: true,
    aliases: ['mentee', 'mentee_names', 'mentee_emails', 'mentee_ids'],
  },
  {
    key: 'startDate',
    label: 'Start date',
    csvHeader: 'Start date',
    required: true,
    aliases: ['start', 'paired_on', 'date_started'],
  },
  {
    key: 'endDate',
    label: 'End date (optional)',
    csvHeader: 'End date',
    aliases: ['end', 'ended_on', 'date_ended'],
  },
  {
    key: 'status',
    label: 'Status (active / paused / ended)',
    csvHeader: 'Status',
    aliases: ['pairing_status', 'state'],
  },
  {
    key: 'cycle',
    label: 'Cycle',
    csvHeader: 'Cycle',
    aliases: ['programme_year', 'cohort'],
  },
  {
    key: 'notes',
    label: 'Notes',
    csvHeader: 'Notes',
    aliases: ['comments', 'remarks'],
  },
];
