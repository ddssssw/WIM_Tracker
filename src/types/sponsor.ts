/**
 * Core domain types and field metadata for WIM Sponsor Tracker.
 * Keeping field definitions centralized ensures forms, tables, and CSV tools stay aligned.
 */

export const SPONSOR_STATUSES = [
  'Not contacted',
  'Contacted',
  'Awaiting reply',
  'In discussion',
  'Confirmed',
  'Declined',
] as const;

export type SponsorStatus = (typeof SPONSOR_STATUSES)[number];

export const SPONSORSHIP_TIERS = [
  'None',
  'Platinum',
  'Gold',
  'Silver',
  'Bronze',
  'In-kind',
  'Custom',
] as const;

export type SponsorshipTier = (typeof SPONSORSHIP_TIERS)[number];

export const PAYMENT_STAGES = [
  'Not applicable',
  'Proposal sent',
  'MOU pending',
  'MOU signed',
  'Invoice sent',
  'Paid / Received',
] as const;

export type PaymentStage = (typeof PAYMENT_STAGES)[number];

export const CONTACT_CHANNELS = [
  'Email',
  'Call',
  'Meeting',
  'WhatsApp',
  'LinkedIn',
  'Other',
] as const;

export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

export interface SecondaryContact {
  id: string;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
}

export interface ContactLogEntry {
  id: string;
  date: string; // ISO date YYYY-MM-DD
  note: string;
  channel?: ContactChannel;
  loggedByUid?: string;
  loggedByName?: string;
  createdAt: string; // ISO timestamp
  updatedAt?: string; // ISO timestamp
}

export interface Sponsor {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  additionalContacts?: SecondaryContact[];
  status: SponsorStatus;
  dateFirstContacted: string; // YYYY-MM-DD or ''
  dateLastContacted: string; // YYYY-MM-DD or ''
  nextFollowUpDate: string; // YYYY-MM-DD or ''
  confirmationDate?: string; // YYYY-MM-DD or ''
  renewalDate?: string; // YYYY-MM-DD or '' (default: 12 months after confirmationDate)
  amountRequested: number; // ZAR
  amountConfirmed: number; // ZAR
  eventPurpose: string;
  sponsorshipTier?: SponsorshipTier;
  paymentStage?: PaymentStage;
  deliverables?: string;
  documentUrl?: string;
  assignedToUid?: string;
  assignedToName?: string;
  notes: string;
  contactLogs: ContactLogEntry[];
  createdByUid?: string;
  createdByName?: string;
  anonymised?: boolean;
  anonymisedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type SponsorInput = Omit<Sponsor, 'id' | 'createdAt' | 'updatedAt' | 'contactLogs'> & {
  contactLogs?: ContactLogEntry[];
};

export type SponsorFieldKey =
  | 'companyName'
  | 'contactPerson'
  | 'email'
  | 'phone'
  | 'status'
  | 'dateFirstContacted'
  | 'dateLastContacted'
  | 'nextFollowUpDate'
  | 'confirmationDate'
  | 'renewalDate'
  | 'amountRequested'
  | 'amountConfirmed'
  | 'eventPurpose'
  | 'assignedToName'
  | 'sponsorshipTier'
  | 'paymentStage'
  | 'deliverables'
  | 'documentUrl'
  | 'notes';

export interface SponsorFieldMeta {
  key: SponsorFieldKey;
  label: string;
  csvHeader: string;
  required?: boolean;
  kind: 'text' | 'email' | 'phone' | 'status' | 'date' | 'currency' | 'tier' | 'payment' | 'url';
  aliases: string[];
}

/**
 * Canonical ordered list of sponsor fields for CSV template generation,
 * CSV export headers, and CSV import column auto-matching.
 */
export const SPONSOR_FIELDS: SponsorFieldMeta[] = [
  {
    key: 'companyName',
    label: 'Company name',
    csvHeader: 'Company name',
    required: true,
    kind: 'text',
    aliases: ['company', 'company name', 'organisation', 'organization', 'sponsor', 'sponsor name', 'business'],
  },
  {
    key: 'contactPerson',
    label: 'Contact person',
    csvHeader: 'Contact person',
    kind: 'text',
    aliases: ['contact', 'contact person', 'contact name', 'name', 'representative', 'rep'],
  },
  {
    key: 'email',
    label: 'Email',
    csvHeader: 'Email',
    kind: 'email',
    aliases: ['email', 'email address', 'e-mail', 'mail'],
  },
  {
    key: 'phone',
    label: 'Phone',
    csvHeader: 'Phone',
    kind: 'phone',
    aliases: ['phone', 'phone number', 'tel', 'telephone', 'mobile', 'cell', 'contact number'],
  },
  {
    key: 'status',
    label: 'Status',
    csvHeader: 'Status',
    kind: 'status',
    aliases: ['status', 'stage', 'outreach status', 'state'],
  },
  {
    key: 'dateFirstContacted',
    label: 'Date first contacted',
    csvHeader: 'Date first contacted',
    kind: 'date',
    aliases: ['date first contacted', 'first contacted', 'initial contact', 'first contact date'],
  },
  {
    key: 'dateLastContacted',
    label: 'Date last contacted',
    csvHeader: 'Date last contacted',
    kind: 'date',
    aliases: ['date last contacted', 'last contacted', 'last contact', 'last contact date'],
  },
  {
    key: 'nextFollowUpDate',
    label: 'Next follow-up date',
    csvHeader: 'Next follow-up date',
    kind: 'date',
    aliases: ['next follow-up date', 'next follow up date', 'follow up', 'follow-up', 'followup', 'next follow up', 'reminder date'],
  },
  {
    key: 'confirmationDate',
    label: 'Confirmation date',
    csvHeader: 'Confirmation date',
    kind: 'date',
    aliases: ['confirmation date', 'confirmed date', 'date confirmed', 'signed date'],
  },
  {
    key: 'renewalDate',
    label: 'Renewal date',
    csvHeader: 'Renewal date',
    kind: 'date',
    aliases: ['renewal date', 'renewal', 'next renewal', 'expiry date'],
  },
  {
    key: 'amountRequested',
    label: 'Amount requested (ZAR)',
    csvHeader: 'Amount requested (ZAR)',
    kind: 'currency',
    aliases: ['amount requested', 'amount requested (zar)', 'requested', 'requested zar', 'ask', 'sponsorship ask'],
  },
  {
    key: 'amountConfirmed',
    label: 'Amount confirmed (ZAR)',
    csvHeader: 'Amount confirmed (ZAR)',
    kind: 'currency',
    aliases: ['amount confirmed', 'amount confirmed (zar)', 'confirmed', 'confirmed zar', 'pledged', 'committed'],
  },
  {
    key: 'eventPurpose',
    label: 'Event or purpose',
    csvHeader: 'Event or purpose',
    kind: 'text',
    aliases: ['event', 'purpose', 'event or purpose', 'event or purpose they are sponsoring', 'campaign', 'initiative'],
  },
  {
    key: 'assignedToName',
    label: 'Assigned owner',
    csvHeader: 'Assigned owner',
    kind: 'text',
    aliases: ['assigned owner', 'owner', 'assigned to', 'committee owner', 'lead', 'member'],
  },
  {
    key: 'sponsorshipTier',
    label: 'Sponsorship tier',
    csvHeader: 'Sponsorship tier',
    kind: 'tier',
    aliases: ['tier', 'sponsorship tier', 'package', 'level'],
  },
  {
    key: 'paymentStage',
    label: 'Payment / MOU stage',
    csvHeader: 'Payment / MOU stage',
    kind: 'payment',
    aliases: ['payment stage', 'payment', 'mou stage', 'fulfilment', 'invoice status', 'paid'],
  },
  {
    key: 'deliverables',
    label: 'Deliverables',
    csvHeader: 'Deliverables',
    kind: 'text',
    aliases: ['deliverables', 'benefits', 'sponsor benefits', 'package deliverables'],
  },
  {
    key: 'documentUrl',
    label: 'Proposal / MOU link',
    csvHeader: 'Proposal / MOU link',
    kind: 'url',
    aliases: ['document link', 'proposal link', 'mou link', 'drive link', 'url', 'link'],
  },
  {
    key: 'notes',
    label: 'Notes',
    csvHeader: 'Notes',
    kind: 'text',
    aliases: ['notes', 'note', 'comments', 'comment', 'details', 'remarks'],
  },
];
