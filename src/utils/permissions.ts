import { DocumentType, FINANCIAL_DOCUMENT_TYPES, SPONSORSHIP_OFFICER_DOCUMENT_TYPES } from '../types/document';
import {
  AuthUser,
  UserRole,
  isAdminRole,
  isMentorshipEditorRole,
  isParticipantRole,
  normalizeUserRole,
} from '../types/auth';
import { ContactLogEntry, Sponsor } from '../types/sponsor';

export interface RolePermissions {
  isAdmin: boolean;
  isReadOnly: boolean;
  isParticipant: boolean;
  canAccessCommitteeWorkspace: boolean;
  canAccessSponsorshipPages: boolean;
  canAccessSelfServicePortal: boolean;
  canViewFollowUps: boolean;
  canCreateSponsor: boolean;
  canEditSponsor: (sponsor: Sponsor) => boolean;
  canDeleteSponsor: (sponsor: Sponsor) => boolean;
  canLogContact: boolean;
  canEditLogEntry: (entry: ContactLogEntry) => boolean;
  canDeleteLogEntry: (entry: ContactLogEntry) => boolean;
  canManageEventTargets: boolean;
  canImportCsv: boolean;
  canManageDiary: boolean;
  canManageRoles: boolean;
  canResetOrClearWorkspace: boolean;
  // Document storage permissions
  canViewDocuments: boolean;
  canViewDocumentType: (docType: DocumentType) => boolean;
  canUploadDocumentType: (docType: DocumentType) => boolean;
  canDeleteDocuments: boolean;
  // Sponsor reports permissions
  canViewSponsorReports: boolean;
  canManageSponsorReports: boolean;
  // Renewals permissions
  canViewRenewals: boolean;
  canManageRenewals: boolean;
  // Notifications & templates permissions
  canManageEmailTemplates: boolean;
  canSendMentorshipReminders: boolean;
  // Mentorship permissions
  canManageMentorship: boolean;
  canViewMentorshipPersonalDetails: boolean;
  canManageMentorshipSettings: boolean;
  canManageReMatchQueue: boolean;
  canViewMentorshipSummary: boolean;
  canManageMentorshipImpactReport: boolean;
  // Help & Feedback permissions
  canViewHelpPage: boolean;
  canEditHelpGuide: boolean;
  canManageFeedbackInbox: boolean;
  // Privacy & POPIA permissions
  canManagePrivacyRequests: boolean;
  canManageRetention: boolean;
  canDeletePersonData: boolean;
  canMaskPersonalDetails: boolean;
  roleSummary: string;
}

const ROLE_SUMMARIES: Record<UserRole, string> = {
  Chairperson:
    'Workspace Admin — full control over sponsors, documents, reports, renewals, follow-ups, office diary, events, mentorship, email templates, help guides, feedback inbox, and role permissions.',
  Treasurer:
    'Treasurer — upload and view financial sponsor documents (Invoices & Proof of payment), view renewals, view sponsors/events, mentorship summaries, and Committee Help.',
  'Sponsorship Officer':
    'Sponsorship Officer — upload and view Proposals & MOUs, build/export Sponsor Impact Reports, manage sponsorship renewals, view mentorship summaries, and Committee Help.',
  'Mentorship Lead':
    'Mentorship Admin — full control over Mentorship menus (Overview, Applications, People, Pairings, Check-ins, Re-match queue, Surveys & Impact Report), Mentorship Notifications, and Committee Help.',
  Committee:
    'Committee (View-only) — view sponsors, events, documents, reports, renewals, shared updates, mentorship summaries, and Committee Help (Follow-ups and private details hidden).',
  Mentor:
    'Self-service Mentor — view your own pairing, log check-ins, manage your profile, submit cycle surveys, request a re-match if needed, and receive your own check-in notifications.',
  Mentee:
    'Self-service Mentee — view your own mentor pairing, log check-ins, manage your profile, submit cycle surveys, request a re-match if needed, and receive your own check-in notifications.',
};

export function getPermissionsForUser(user: AuthUser | null): RolePermissions {
  if (!user) {
    return {
      isAdmin: false,
      isReadOnly: true,
      isParticipant: false,
      canAccessCommitteeWorkspace: false,
      canAccessSponsorshipPages: false,
      canAccessSelfServicePortal: false,
      canViewFollowUps: false,
      canCreateSponsor: false,
      canEditSponsor: () => false,
      canDeleteSponsor: () => false,
      canLogContact: false,
      canEditLogEntry: () => false,
      canDeleteLogEntry: () => false,
      canManageEventTargets: false,
      canImportCsv: false,
      canManageDiary: false,
      canManageRoles: false,
      canResetOrClearWorkspace: false,
      canViewDocuments: false,
      canViewDocumentType: () => false,
      canUploadDocumentType: () => false,
      canDeleteDocuments: false,
      canViewSponsorReports: false,
      canManageSponsorReports: false,
      canViewRenewals: false,
      canManageRenewals: false,
      canManageEmailTemplates: false,
      canSendMentorshipReminders: false,
      canManageMentorship: false,
      canViewMentorshipPersonalDetails: false,
      canManageMentorshipSettings: false,
      canManageReMatchQueue: false,
      canViewMentorshipSummary: false,
      canManageMentorshipImpactReport: false,
      canViewHelpPage: false,
      canEditHelpGuide: false,
      canManageFeedbackInbox: false,
      canManagePrivacyRequests: false,
      canManageRetention: false,
      canDeletePersonData: false,
      canMaskPersonalDetails: false,
      roleSummary: 'Sign in required.',
    };
  }

  const role = normalizeUserRole(user.role);
  const participant = isParticipantRole(role);
  if (participant) {
    return {
      isAdmin: false,
      isReadOnly: true,
      isParticipant: true,
      canAccessCommitteeWorkspace: false,
      canAccessSponsorshipPages: false,
      canAccessSelfServicePortal: true,
      canViewFollowUps: false,
      canCreateSponsor: false,
      canEditSponsor: () => false,
      canDeleteSponsor: () => false,
      canLogContact: false,
      canEditLogEntry: () => false,
      canDeleteLogEntry: () => false,
      canManageEventTargets: false,
      canImportCsv: false,
      canManageDiary: false,
      canManageRoles: false,
      canResetOrClearWorkspace: false,
      canViewDocuments: false,
      canViewDocumentType: () => false,
      canUploadDocumentType: () => false,
      canDeleteDocuments: false,
      canViewSponsorReports: false,
      canManageSponsorReports: false,
      canViewRenewals: false,
      canManageRenewals: false,
      canManageEmailTemplates: false,
      canSendMentorshipReminders: false,
      canManageMentorship: false,
      canViewMentorshipPersonalDetails: false,
      canManageMentorshipSettings: false,
      canManageReMatchQueue: false,
      canViewMentorshipSummary: false,
      canManageMentorshipImpactReport: false,
      canViewHelpPage: false,
      canEditHelpGuide: false,
      canManageFeedbackInbox: false,
      canManagePrivacyRequests: false,
      canManageRetention: false,
      canDeletePersonData: false,
      canMaskPersonalDetails: false,
      roleSummary: ROLE_SUMMARIES[role],
    };
  }

  const admin = isAdminRole(role);
  const isTreasurer = role === 'Treasurer';
  const isSponsorshipOfficer = role === 'Sponsorship Officer';
  const mentorshipEditor = isMentorshipEditorRole(role);
  const mentorshipOnly = role === 'Mentorship Lead';
  const canSeeSponsorSide = !mentorshipOnly;

  const canViewDocumentType = (docType: DocumentType): boolean => {
    if (admin || role === 'Committee') return true;
    if (isTreasurer) return FINANCIAL_DOCUMENT_TYPES.has(docType);
    if (isSponsorshipOfficer) return SPONSORSHIP_OFFICER_DOCUMENT_TYPES.has(docType);
    return false;
  };

  const canUploadDocumentType = (docType: DocumentType): boolean => {
    if (admin) return true;
    if (isTreasurer) return FINANCIAL_DOCUMENT_TYPES.has(docType);
    if (isSponsorshipOfficer) return SPONSORSHIP_OFFICER_DOCUMENT_TYPES.has(docType);
    return false;
  };

  return {
    isAdmin: admin,
    isReadOnly: !admin,
    isParticipant: false,
    canAccessCommitteeWorkspace: true,
    canAccessSponsorshipPages: canSeeSponsorSide,
    canAccessSelfServicePortal: false,
    canViewFollowUps: admin,
    canCreateSponsor: admin,
    canEditSponsor: () => admin,
    canDeleteSponsor: () => admin,
    canLogContact: admin,
    canEditLogEntry: () => admin,
    canDeleteLogEntry: () => admin,
    canManageEventTargets: admin,
    canImportCsv: admin,
    canManageDiary: admin,
    canManageRoles: admin,
    canResetOrClearWorkspace: admin,
    canViewDocuments: canSeeSponsorSide,
    canViewDocumentType,
    canUploadDocumentType,
    canDeleteDocuments: admin,
    canViewSponsorReports: canSeeSponsorSide,
    canManageSponsorReports: admin || isSponsorshipOfficer,
    canViewRenewals: canSeeSponsorSide,
    canManageRenewals: admin || isSponsorshipOfficer,
    canManageEmailTemplates: admin,
    canSendMentorshipReminders: mentorshipEditor,
    canManageMentorship: mentorshipEditor,
    canViewMentorshipPersonalDetails: mentorshipEditor,
    canManageMentorshipSettings: mentorshipEditor,
    canManageReMatchQueue: mentorshipEditor,
    canViewMentorshipSummary: true,
    canManageMentorshipImpactReport: mentorshipEditor,
    canViewHelpPage: true,
    canEditHelpGuide: admin,
    canManageFeedbackInbox: admin,
    canManagePrivacyRequests: admin,
    canManageRetention: admin,
    canDeletePersonData: admin,
    canMaskPersonalDetails: role === 'Committee',
    roleSummary: ROLE_SUMMARIES[role],
  };
}
