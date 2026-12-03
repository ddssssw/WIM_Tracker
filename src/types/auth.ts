/**
 * Authentication and user profile types designed to align with Firebase Auth
 * (`uid`, `email`, `displayName`, `photoURL`) plus a Firestore `/users/{uid}` role record.
 *
 * Access model:
 * - `Chairperson` is the workspace Admin (full control across all modules & settings).
 * - `Treasurer` handles financial sponsor documents (Invoices, Proof of payment) & renewals view.
 * - `Sponsorship Officer` handles sponsor proposals/MOUs, sponsor impact reports & renewals.
 * - `Mentorship Lead` has full edit control strictly within the Mentorship module menus.
 * - `Committee` is View-Only in the committee workspace (Follow-ups & private details hidden).
 * - `Mentor` and `Mentee` are invite-only self-service participants restricted strictly to their own pairing & check-ins.
 */

export const COMMITTEE_ROLES = [
  'Chairperson',
  'Treasurer',
  'Sponsorship Officer',
  'Mentorship Lead',
  'Committee',
] as const;

export type CommitteeRole = (typeof COMMITTEE_ROLES)[number];

export const PARTICIPANT_ROLES = ['Mentor', 'Mentee'] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

export type UserRole = CommitteeRole | ParticipantRole;

export function normalizeUserRole(role: string | undefined | null): UserRole {
  if (
    role === 'Chairperson' ||
    role === 'Treasurer' ||
    role === 'Sponsorship Officer' ||
    role === 'Mentorship Lead' ||
    role === 'Committee'
  ) {
    return role;
  }
  if (role === 'Mentor' || role === 'Mentee') {
    return role;
  }
  return 'Committee';
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'Chairperson';
}

export function isMentorshipEditorRole(role: UserRole): boolean {
  return role === 'Chairperson' || role === 'Mentorship Lead';
}

export function isParticipantRole(role: UserRole): boolean {
  return role === 'Mentor' || role === 'Mentee';
}

export function getRoleAccessLabel(role: UserRole): string {
  const normalized = normalizeUserRole(role);
  if (normalized === 'Chairperson') return 'Admin';
  if (normalized === 'Treasurer') return 'Finance Docs & Renewals';
  if (normalized === 'Sponsorship Officer') return 'Sponsor Docs, Reports & Renewals';
  if (normalized === 'Mentorship Lead') return 'Mentorship Admin';
  if (normalized === 'Mentor' || normalized === 'Mentee') return 'Self-service Check-in';
  return 'View only';
}

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  linkedPersonId?: string;
  photoURL?: string;
  createdAt: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface SignUpPayload {
  displayName: string;
  email: string;
  password: string;
  role: CommitteeRole;
  adminPasscode?: string;
}

export interface MentorshipInvite {
  token: string;
  personId: string;
  email: string;
  fullName: string;
  role: ParticipantRole;
  cycle: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
}

export interface AcceptInvitePayload {
  token: string;
  displayName: string;
  password: string;
}
