export const DOCUMENT_TYPES = [
  'Proposal',
  'MOU',
  'Invoice',
  'Proof of payment',
  'Logo',
  'Report',
  'Other',
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const FINANCIAL_DOCUMENT_TYPES: ReadonlySet<DocumentType> = new Set([
  'Invoice',
  'Proof of payment',
]);

export const SPONSORSHIP_OFFICER_DOCUMENT_TYPES: ReadonlySet<DocumentType> = new Set([
  'Proposal',
  'MOU',
]);

export const ALLOWED_DOCUMENT_MIME_TYPES: Record<string, string[]> = {
  pdf: ['application/pdf'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
  ],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
  ],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
};

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface SponsorDocumentVersion {
  versionNumber: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedByUid: string;
  uploadedByName: string;
  uploadedAt: string;
  notes?: string;
}

export interface SponsorDocument {
  id: string;
  sponsorId: string;
  sponsorName: string;
  type: DocumentType;
  title: string;
  date: string; // YYYY-MM-DD
  uploadedByUid: string;
  uploadedByName: string;
  uploadedAt: string;
  notes: string;
  eventName?: string;
  cycle: string;
  currentVersion: SponsorDocumentVersion;
  versions: SponsorDocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface SponsorDocumentUploadInput {
  sponsorId: string;
  sponsorName: string;
  type: DocumentType;
  title: string;
  date: string;
  notes: string;
  eventName?: string;
  cycle: string;
}

export interface MissingDocumentIssue {
  sponsorId: string;
  sponsorName: string;
  eventName: string;
  amountConfirmed: number;
  paymentStage: string;
  missingMou: boolean;
  missingInvoice: boolean;
  hasLegacyLink: boolean;
}
