import {
  AcceptInvitePayload,
  AuthUser,
  COMMITTEE_ROLES,
  CommitteeRole,
  MentorshipInvite,
  ParticipantRole,
  SignInCredentials,
  SignUpPayload,
  isMentorshipEditorRole,
  isParticipantRole,
  normalizeUserRole,
} from '../types/auth';
import { generateId } from '../utils/formatters';

export interface InviteInspectionResult {
  status: 'valid' | 'used' | 'expired' | 'invalid';
  invite: MentorshipInvite | null;
}

/**
 * AuthService interface designed to mirror Firebase Authentication + Firestore user profiles
 * and `/mentorshipInvites/{token}` invite documents.
 *
 * Access model:
 * - `Chairperson` is the Admin (full write/diary/event/mentorship control).
 * - `Mentorship Lead` has full edit control in Mentorship and view-only access elsewhere.
 * - Other committee roles are View-Only committee viewers.
 * - `Mentor` and `Mentee` are invite-only self-service accounts strictly scoped to their own pairing.
 */
export interface AuthService {
  onAuthStateChanged(callback: (user: AuthUser | null) => void): () => void;
  signInWithEmail(credentials: SignInCredentials): Promise<AuthUser>;
  signUpWithEmail(payload: SignUpPayload): Promise<AuthUser>;
  signInWithGoogle(): Promise<AuthUser>;
  signInAsSampleParticipant(role: ParticipantRole): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  resetLocalPassword(email: string, newPassword: string): Promise<void>;
  updateProfile(updates: { displayName?: string; email?: string; role?: CommitteeRole }): Promise<AuthUser>;
  listCommitteeMembers(): Promise<AuthUser[]>;
  updateMemberRole(targetUid: string, nextRole: CommitteeRole): Promise<AuthUser[]>;
  hasExistingChairperson(): boolean;
  getAdminPasscode(): string;
  setAdminPasscode(passcode: string): void;
  // Invite-only participant creation
  createMentorshipInvite(params: {
    personId: string;
    email: string;
    fullName: string;
    role: ParticipantRole;
    cycle: string;
  }): Promise<MentorshipInvite>;
  inspectInviteToken(token: string): InviteInspectionResult;
  acceptMentorshipInvite(payload: AcceptInvitePayload): Promise<AuthUser>;
  listMentorshipInvites(): Promise<MentorshipInvite[]>;
  listRegisteredParticipantEmails(): Promise<string[]>;
  scrubParticipantPii(personId: string, email: string): Promise<void>;
  signOut(): Promise<void>;
}

interface StoredAccount {
  user: AuthUser;
  passwordDigest: string;
}

const ACCOUNTS_KEY = 'wim_sponsor_tracker_v1_accounts';
const SESSION_KEY = 'wim_sponsor_tracker_v1_session';
const ADMIN_CODE_KEY = 'wim_sponsor_tracker_v1_admin_code';
const INVITES_KEY = 'wim_mentorship_invites_v1';
const DEFAULT_ADMIN_CODE = 'WIM2026';

function simpleDigest(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `loc_${(hash >>> 0).toString(16)}`;
}

function generateSecureToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function buildSampleParticipantAccounts(): StoredAccount[] {
  const now = new Date().toISOString();
  return [
    {
      user: {
        uid: 'uid_sample_mentor_nomsa',
        email: 'nomsa.dlamini.sample@example.invalid',
        displayName: 'Nomsa Dlamini (Sample)',
        role: 'Mentor',
        linkedPersonId: 'mper_sample_mentor_1',
        createdAt: now,
      },
      passwordDigest: simpleDigest('sample-mentor-preview'),
    },
    {
      user: {
        uid: 'uid_sample_mentee_ayanda',
        email: 'ayanda.sithole.sample@example.invalid',
        displayName: 'Ayanda Sithole (Sample)',
        role: 'Mentee',
        linkedPersonId: 'mper_sample_mentee_1',
        createdAt: now,
      },
      passwordDigest: simpleDigest('sample-mentee-preview'),
    },
  ];
}

class LocalAuthService implements AuthService {
  private listeners = new Set<(user: AuthUser | null) => void>();

  private readAccounts(): StoredAccount[] {
    let parsed: StoredAccount[] = [];
    try {
      const raw = window.localStorage.getItem(ACCOUNTS_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data)) parsed = data;
      }
    } catch {
      parsed = [];
    }

    // Ensure sample Mentor & Mentee test accounts exist and normalize any legacy role names
    const normalizedAccounts = parsed.map((acc) => {
      const normalizedRole = normalizeUserRole(acc.user.role);
      return normalizedRole !== acc.user.role
        ? { ...acc, user: { ...acc.user, role: normalizedRole } }
        : acc;
    });
    let changed = normalizedAccounts.some((acc, i) => acc !== parsed[i]);
    const nextAccounts = [...normalizedAccounts];

    const samples = buildSampleParticipantAccounts();
    for (const sample of samples) {
      if (
        !nextAccounts.some(
          (a) => a.user.uid === sample.user.uid || a.user.email === sample.user.email
        )
      ) {
        nextAccounts.push(sample);
        changed = true;
      }
    }
    if (changed) {
      this.writeAccounts(nextAccounts);
    }
    return nextAccounts;
  }

  private writeAccounts(accounts: StoredAccount[]): void {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  private readInvites(): MentorshipInvite[] {
    try {
      const raw = window.localStorage.getItem(INVITES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeInvites(invites: MentorshipInvite[]): void {
    window.localStorage.setItem(INVITES_KEY, JSON.stringify(invites));
  }

  private getCurrentSession(): AuthUser | null {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthUser;
      return { ...parsed, role: normalizeUserRole(parsed.role) };
    } catch {
      return null;
    }
  }

  private setCurrentSession(user: AuthUser | null): void {
    if (user) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
    this.listeners.forEach((cb) => cb(user));
  }

  hasExistingChairperson(): boolean {
    const accounts = this.readAccounts();
    return accounts.some((acc) => acc.user.role === 'Chairperson');
  }

  getAdminPasscode(): string {
    return window.localStorage.getItem(ADMIN_CODE_KEY) || DEFAULT_ADMIN_CODE;
  }

  setAdminPasscode(passcode: string): void {
    const current = this.getCurrentSession();
    if (!current || current.role !== 'Chairperson') {
      throw new Error('Only the Chairperson (Admin) can change the Admin passcode.');
    }
    const clean = passcode.trim();
    if (clean.length < 4) {
      throw new Error('Admin passcode must be at least 4 characters.');
    }
    window.localStorage.setItem(ADMIN_CODE_KEY, clean);
  }

  onAuthStateChanged(callback: (user: AuthUser | null) => void): () => void {
    this.listeners.add(callback);
    const timer = window.setTimeout(() => {
      callback(this.getCurrentSession());
    }, 0);

    return () => {
      window.clearTimeout(timer);
      this.listeners.delete(callback);
    };
  }

  async signInWithEmail({ email, password }: SignInCredentials): Promise<AuthUser> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error('Enter both your email address and password.');
    }

    const accounts = this.readAccounts();
    const match = accounts.find((acc) => acc.user.email.toLowerCase() === normalizedEmail);

    if (!match || match.passwordDigest !== simpleDigest(password)) {
      throw new Error('Invalid email or password.');
    }

    this.setCurrentSession(match.user);
    return match.user;
  }

  async signUpWithEmail({
    displayName,
    email,
    password,
    role,
    adminPasscode,
  }: SignUpPayload): Promise<AuthUser> {
    // Self-signup is strictly blocked for Mentor and Mentee roles (must use an invite link)
    if (!COMMITTEE_ROLES.includes(role)) {
      throw new Error(
        'Mentor and Mentee accounts cannot self-register. Please use an invitation link from the WIM committee.'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();

    if (!cleanName) {
      throw new Error('Full name is required.');
    }
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const accounts = this.readAccounts();
    if (accounts.some((acc) => acc.user.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email already exists. Try signing in instead.');
    }

    if (role === 'Chairperson' && this.hasExistingChairperson()) {
      const code = (adminPasscode ?? '').trim();
      if (code !== this.getAdminPasscode()) {
        throw new Error(
          'A Chairperson admin already exists. Enter the Chairperson passcode or choose Committee (View only).'
        );
      }
    }

    const newUser: AuthUser = {
      uid: generateId('uid'),
      email: normalizedEmail,
      displayName: cleanName,
      role,
      createdAt: new Date().toISOString(),
    };

    this.writeAccounts([
      ...accounts,
      { user: newUser, passwordDigest: simpleDigest(password) },
    ]);
    this.setCurrentSession(newUser);
    return newUser;
  }

  async signInWithGoogle(): Promise<AuthUser> {
    // Local preview fallback signs in as the WIM Chairperson (Admin)
    const accounts = this.readAccounts();
    const chairEmail = 'chairperson@wimwits.org.za';
    const existing = accounts.find((acc) => acc.user.email === chairEmail);

    if (existing) {
      this.setCurrentSession(existing.user);
      return existing.user;
    }

    const chairUser: AuthUser = {
      uid: 'uid_wim_chairperson_admin',
      email: chairEmail,
      displayName: 'WIM Chairperson',
      role: 'Chairperson',
      createdAt: new Date().toISOString(),
    };

    this.writeAccounts([
      ...accounts,
      { user: chairUser, passwordDigest: simpleDigest('local-google-preview') },
    ]);
    this.setCurrentSession(chairUser);
    return chairUser;
  }

  async signInAsSampleParticipant(role: ParticipantRole): Promise<AuthUser> {
    const accounts = this.readAccounts();
    const targetUid =
      role === 'Mentor' ? 'uid_sample_mentor_nomsa' : 'uid_sample_mentee_ayanda';
    const existing = accounts.find((acc) => acc.user.uid === targetUid);
    if (!existing) {
      throw new Error(`Sample ${role} account unavailable.`);
    }
    this.setCurrentSession(existing.user);
    return existing.user;
  }

  async sendPasswordReset(email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address to reset your password.');
    }
  }

  async resetLocalPassword(email: string, newPassword: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address.');
    }
    if (newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const accounts = this.readAccounts();
    const idx = accounts.findIndex((acc) => acc.user.email.toLowerCase() === normalizedEmail);
    if (idx === -1) {
      throw new Error('No account found with that email address.');
    }

    const next = [...accounts];
    next[idx] = {
      ...next[idx],
      passwordDigest: simpleDigest(newPassword),
    };
    this.writeAccounts(next);
  }

  async updateProfile(updates: {
    displayName?: string;
    email?: string;
    role?: CommitteeRole;
  }): Promise<AuthUser> {
    const current = this.getCurrentSession();
    if (!current) {
      throw new Error('You must be signed in to update your profile.');
    }

    // Participants can never escalate or change their role via updateProfile
    let nextRole = current.role;
    if (!isParticipantRole(current.role)) {
      if (updates.role && current.role === 'Chairperson') {
        nextRole = updates.role;
      } else if (
        updates.role &&
        updates.role !== 'Chairperson' &&
        current.role !== 'Chairperson'
      ) {
        nextRole = updates.role;
      }
    }

    const nextEmail = updates.email?.trim().toLowerCase() || current.email;
    if (nextEmail !== current.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        throw new Error('Enter a valid email address.');
      }
      const accounts = this.readAccounts();
      if (
        accounts.some(
          (acc) => acc.user.uid !== current.uid && acc.user.email.toLowerCase() === nextEmail
        )
      ) {
        throw new Error('That email address is already linked to another account.');
      }
    }

    const updatedUser: AuthUser = {
      ...current,
      displayName: updates.displayName?.trim() || current.displayName,
      email: nextEmail,
      role: nextRole,
    };

    const accounts = this.readAccounts();
    const nextAccounts = accounts.map((acc) =>
      acc.user.uid === updatedUser.uid ? { ...acc, user: updatedUser } : acc
    );
    this.writeAccounts(nextAccounts);
    this.setCurrentSession(updatedUser);
    return updatedUser;
  }

  async listCommitteeMembers(): Promise<AuthUser[]> {
    const current = this.getCurrentSession();
    // Mentor and Mentee accounts cannot enumerate committee members
    if (!current || isParticipantRole(current.role)) {
      return [];
    }

    const accounts = this.readAccounts()
      .map((a) => a.user)
      .filter((u) => !isParticipantRole(u.role));
    const byUid = new Map<string, AuthUser>();
    for (const member of accounts) {
      byUid.set(member.uid, member);
    }
    if (!isParticipantRole(current.role)) {
      byUid.set(current.uid, current);
    }
    return Array.from(byUid.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName)
    );
  }

  async updateMemberRole(targetUid: string, nextRole: CommitteeRole): Promise<AuthUser[]> {
    const current = this.getCurrentSession();
    if (!current || current.role !== 'Chairperson') {
      throw new Error('Only the Chairperson (Admin) can change committee roles.');
    }
    if (!COMMITTEE_ROLES.includes(nextRole)) {
      throw new Error('Invalid committee role.');
    }

    const accounts = this.readAccounts();
    const target = accounts.find((acc) => acc.user.uid === targetUid);
    if (!target || isParticipantRole(target.user.role)) {
      throw new Error('Mentor and Mentee participant accounts cannot be reassigned committee roles.');
    }

    const nextAccounts = accounts.map((acc) =>
      acc.user.uid === targetUid ? { ...acc, user: { ...acc.user, role: nextRole } } : acc
    );
    this.writeAccounts(nextAccounts);

    if (current.uid === targetUid) {
      this.setCurrentSession({ ...current, role: nextRole });
    }

    return nextAccounts
      .map((a) => a.user)
      .filter((u) => !isParticipantRole(u.role))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  /* =========================================================
     INVITE-ONLY MENTOR & MENTEE ACCOUNT CREATION
     ========================================================= */

  async createMentorshipInvite(params: {
    personId: string;
    email: string;
    fullName: string;
    role: ParticipantRole;
    cycle: string;
  }): Promise<MentorshipInvite> {
    const current = this.getCurrentSession();
    if (!current || !isMentorshipEditorRole(current.role)) {
      throw new Error('Only the Chairperson or Mentorship Lead can send portal invites.');
    }

    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Participant must have a valid email address before inviting.');
    }

    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const invite: MentorshipInvite = {
      token: generateSecureToken(),
      personId: params.personId,
      email: cleanEmail,
      fullName: params.fullName.trim(),
      role: params.role,
      cycle: params.cycle,
      createdByUid: current.uid,
      createdByName: current.displayName,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };

    const existing = this.readInvites();
    // Replace any unused older invite for the same person/email
    const filtered = existing.filter(
      (i) => !(i.personId === params.personId && !i.usedAt)
    );
    this.writeInvites([invite, ...filtered]);
    return invite;
  }

  inspectInviteToken(token: string): InviteInspectionResult {
    const cleanToken = token.trim();
    if (!cleanToken) return { status: 'invalid', invite: null };
    const invites = this.readInvites();
    const invite = invites.find((i) => i.token === cleanToken) ?? null;
    if (!invite) return { status: 'invalid', invite: null };
    if (invite.usedAt) return { status: 'used', invite };
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      return { status: 'expired', invite };
    }
    return { status: 'valid', invite };
  }

  async acceptMentorshipInvite(payload: AcceptInvitePayload): Promise<AuthUser> {
    const inspection = this.inspectInviteToken(payload.token);
    if (inspection.status === 'invalid' || !inspection.invite) {
      throw new Error('This mentorship invitation link is invalid.');
    }
    if (inspection.status === 'used') {
      throw new Error('This invitation link has already been used. Please sign in instead.');
    }
    if (inspection.status === 'expired') {
      throw new Error('This invitation link has expired. Ask the Mentorship Lead for a new invite.');
    }

    const invite = inspection.invite;
    const cleanName = payload.displayName.trim() || invite.fullName;
    if (payload.password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const accounts = this.readAccounts();
    if (accounts.some((acc) => acc.user.email.toLowerCase() === invite.email.toLowerCase())) {
      throw new Error(
        `An account for ${invite.email} already exists. Please sign in or reset your password.`
      );
    }

    const newUser: AuthUser = {
      uid: generateId('uid'),
      email: invite.email,
      displayName: cleanName,
      role: invite.role,
      linkedPersonId: invite.personId,
      createdAt: new Date().toISOString(),
    };

    this.writeAccounts([
      ...accounts,
      { user: newUser, passwordDigest: simpleDigest(payload.password) },
    ]);

    const invites = this.readInvites().map((i) =>
      i.token === invite.token ? { ...i, usedAt: new Date().toISOString() } : i
    );
    this.writeInvites(invites);

    this.setCurrentSession(newUser);
    return newUser;
  }

  async listMentorshipInvites(): Promise<MentorshipInvite[]> {
    const current = this.getCurrentSession();
    if (!current || !isMentorshipEditorRole(current.role)) {
      return [];
    }
    return this.readInvites();
  }

  async listRegisteredParticipantEmails(): Promise<string[]> {
    const current = this.getCurrentSession();
    if (!current || !isMentorshipEditorRole(current.role)) {
      return [];
    }
    return this.readAccounts()
      .filter((a) => isParticipantRole(a.user.role))
      .map((a) => a.user.email.toLowerCase());
  }

  async scrubParticipantPii(personId: string, email: string): Promise<void> {
    const current = this.getCurrentSession();
    if (!current || current.role !== 'Chairperson') {
      throw new Error('Only the Chairperson (Admin) can remove participant account PII.');
    }
    const cleanEmail = email.trim().toLowerCase();

    // Remove unused or matching mentorship invites containing personal details
    const invites = this.readInvites();
    const filteredInvites = invites.filter(
      (i) => i.personId !== personId && i.email.trim().toLowerCase() !== cleanEmail
    );
    if (filteredInvites.length !== invites.length) {
      this.writeInvites(filteredInvites);
    }

    // Anonymise matching Mentor/Mentee participant login accounts while keeping uid non-colliding
    const accounts = this.readAccounts();
    let changed = false;
    const updatedAccounts = accounts.map((acc) => {
      if (!isParticipantRole(acc.user.role)) return acc;
      const matchesPerson =
        acc.user.linkedPersonId === personId ||
        (cleanEmail && acc.user.email.trim().toLowerCase() === cleanEmail);
      if (!matchesPerson) return acc;
      changed = true;
      return {
        ...acc,
        user: {
          ...acc.user,
          displayName: `Anonymised ${acc.user.role}`,
          email: `anonymised-${acc.user.uid}@redacted.invalid`,
        },
      };
    });
    if (changed) {
      this.writeAccounts(updatedAccounts);
    }
  }

  async signOut(): Promise<void> {
    this.setCurrentSession(null);
  }
}

export const authService: AuthService = new LocalAuthService();
