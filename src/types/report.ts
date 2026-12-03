export const REPORT_STATUSES = ['Not started', 'Draft', 'Sent'] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface DeliverableCheckItem {
  id: string;
  label: string;
  delivered: boolean;
}

export interface ReportPhoto {
  id: string;
  caption: string;
  dataUrl: string;
  fileName: string;
}

export interface AnonymisedProgrammeStats {
  totalMentors: number;
  totalMentees: number;
  activePairings: number;
  eventsHeld: number;
}

export interface MentorshipImpactQuote {
  id: string;
  roleLabel: string;
  quote: string;
}

export interface MentorshipBreakdownBucket {
  label: string;
  count: number;
}

export interface MentorshipImpactReportConfig {
  cycle: string;
  executiveSummary: string;
  sponsorThankYou: string;
  updatedAt: string;
  updatedBy: string;
}

export interface MentorshipImpactReportData {
  cycle: string;
  totalMentors: number;
  totalMentees: number;
  optedInParticipantsCount: number;
  excludedByConsentCount: number;
  pairingsMade: number;
  totalCheckIns: number;
  averageCheckInsPerPair: number;
  surveyResponseCount: number;
  surveyAverages: {
    overallSatisfaction: number;
    mentorSupport: number;
    communication: number;
    goalsProgress: number;
    combinedAverage: number;
  };
  anonymisedQuotes: MentorshipImpactQuote[];
  yearBreakdown: MentorshipBreakdownBucket[];
  hiddenYearGroupCount: number;
  fieldBreakdown: MentorshipBreakdownBucket[];
  hiddenFieldGroupCount: number;
  config: MentorshipImpactReportConfig;
}

export interface SponsorImpactReport {
  id: string;
  sponsorId: string;
  sponsorName: string;
  cycle: string;
  status: ReportStatus;
  sponsorshipTier: string;
  amountContributed: number;
  eventsSupported: string;
  deliverablesChecklist: DeliverableCheckItem[];
  impactStatement: string;
  thankYouMessage: string;
  includeProgrammeStats: boolean;
  attachedMentorshipCycle?: string;
  includePhotos: boolean;
  photos: ReportPhoto[];
  lastEditedByUid?: string;
  lastEditedByName?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SponsorReportUpdateInput {
  status?: ReportStatus;
  sponsorshipTier?: string;
  amountContributed?: number;
  eventsSupported?: string;
  deliverablesChecklist?: DeliverableCheckItem[];
  impactStatement?: string;
  thankYouMessage?: string;
  includeProgrammeStats?: boolean;
  attachedMentorshipCycle?: string;
  includePhotos?: boolean;
  photos?: ReportPhoto[];
}
