/**
 * Canonical Firestore collection, subcollection, and Firebase Storage paths.
 * Keeping paths centralized avoids string mismatches across services and security rules.
 *
 * Security rule notes:
 * - Committee workspace collections (`SPONSORS`, `DIARY`, `SETTINGS`, `SPONSOR_DOCUMENTS`, `SPONSOR_REPORTS`)
 *   deny access to `Mentor` and `Mentee`.
 * - `SPONSOR_DOCUMENTS`: Chairperson full control; Treasurer read/create only for `Invoice` & `Proof of payment`;
 *   Sponsorship Officer read/create only for `Proposal` & `MOU`; Committee read-only; Mentorship Lead denied.
 * - `SPONSOR_REPORTS`: Chairperson & Sponsorship Officer read/write; Treasurer & Committee read-only.
 * - `NOTIFICATIONS` & `NOTIFICATION_PREFERENCES`: Users can only read/write items matching their uid or allowed role.
 * - `EMAIL_TEMPLATES`: Readable by authenticated committee; writable ONLY by Chairperson.
 */

export const FIRESTORE_COLLECTIONS = {
  USERS: 'users',
  SPONSORS: 'sponsors',
  CONTACT_LOGS_SUBCOLLECTION: 'contactLogs',
  SETTINGS: 'settings',
  DIARY: 'diary',
  SPONSOR_DOCUMENTS: 'sponsorDocuments',
  SPONSOR_REPORTS: 'sponsorReports',
  NOTIFICATIONS: 'notifications',
  NOTIFICATION_PREFERENCES: 'notificationPreferences',
  EMAIL_TEMPLATES: 'emailTemplates',
  MENTORSHIP_PEOPLE: 'mentorshipPeople',
  MENTORSHIP_PEOPLE_PRIVATE_SUBCOLLECTION: 'private',
  MENTORSHIP_APPLICATIONS: 'mentorshipApplications',
  MENTORSHIP_PAIRINGS: 'mentorshipPairings',
  MENTORSHIP_CHECKINS: 'mentorshipCheckIns',
  MENTORSHIP_INVITES: 'mentorshipInvites',
  REMATCH_REQUESTS: 'mentorshipReMatchRequests',
  MENTORSHIP_SURVEYS: 'mentorshipSurveys',
  HELP_GUIDES: 'committeeHelpGuides',
  FEEDBACK_SUBMISSIONS: 'feedbackSubmissions',
  PRIVACY_CONFIG: 'privacyConfig',
  USER_CONSENTS: 'userConsents',
  PRIVACY_REQUESTS: 'privacyRequests',
  PII_ACCESS_LOGS: 'piiAccessLogs',
} as const;

export function sponsorDocPath(sponsorId: string): string {
  return `${FIRESTORE_COLLECTIONS.SPONSORS}/${sponsorId}`;
}

export function userDocPath(uid: string): string {
  return `${FIRESTORE_COLLECTIONS.USERS}/${uid}`;
}

export function sponsorContactLogsPath(sponsorId: string): string {
  return `${FIRESTORE_COLLECTIONS.SPONSORS}/${sponsorId}/${FIRESTORE_COLLECTIONS.CONTACT_LOGS_SUBCOLLECTION}`;
}

export function sponsorDocumentStoragePath(
  sponsorId: string,
  docId: string,
  versionNumber: number,
  fileName: string
): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '_');
  return `sponsors/${sponsorId}/documents/${docId}/v${versionNumber}_${safeName}`;
}

export function mentorshipPersonPrivatePath(personId: string): string {
  return `${FIRESTORE_COLLECTIONS.MENTORSHIP_PEOPLE}/${personId}/${FIRESTORE_COLLECTIONS.MENTORSHIP_PEOPLE_PRIVATE_SUBCOLLECTION}/contact`;
}
