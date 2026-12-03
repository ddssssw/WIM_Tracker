import React, { createContext, useContext, useEffect, useState } from 'react';
import { InviteInspectionResult, authService } from '../services/authService';
import {
  AcceptInvitePayload,
  AuthUser,
  CommitteeRole,
  MentorshipInvite,
  ParticipantRole,
  SignInCredentials,
  SignUpPayload,
} from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  committeeMembers: AuthUser[];
  hasExistingChairperson: boolean;
  signInWithEmail: (credentials: SignInCredentials) => Promise<AuthUser>;
  signUpWithEmail: (payload: SignUpPayload) => Promise<AuthUser>;
  signInWithGoogle: () => Promise<AuthUser>;
  signInAsSampleParticipant: (role: ParticipantRole) => Promise<AuthUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  resetLocalPassword: (email: string, newPassword: string) => Promise<void>;
  updateProfile: (updates: {
    displayName?: string;
    email?: string;
    role?: CommitteeRole;
  }) => Promise<AuthUser>;
  updateMemberRole: (targetUid: string, nextRole: CommitteeRole) => Promise<void>;
  getAdminPasscode: () => string;
  setAdminPasscode: (passcode: string) => void;
  createMentorshipInvite: (params: {
    personId: string;
    email: string;
    fullName: string;
    role: ParticipantRole;
    cycle: string;
  }) => Promise<MentorshipInvite>;
  inspectInviteToken: (token: string) => InviteInspectionResult;
  acceptMentorshipInvite: (payload: AcceptInvitePayload) => Promise<AuthUser>;
  listMentorshipInvites: () => Promise<MentorshipInvite[]>;
  listRegisteredParticipantEmails: () => Promise<string[]>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [committeeMembers, setCommitteeMembers] = useState<AuthUser[]>([]);
  const [hasExistingChairperson, setHasExistingChairperson] = useState(false);

  const refreshMembers = () => {
    setHasExistingChairperson(authService.hasExistingChairperson());
    void authService.listCommitteeMembers().then((members) => {
      setCommitteeMembers(members);
    });
  };

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChanged((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      refreshMembers();
    });
    return unsubscribe;
  }, []);

  const value: AuthContextValue = {
    user,
    authReady,
    committeeMembers,
    hasExistingChairperson,
    signInWithEmail: (creds) => authService.signInWithEmail(creds),
    signUpWithEmail: (payload) => authService.signUpWithEmail(payload),
    signInWithGoogle: () => authService.signInWithGoogle(),
    signInAsSampleParticipant: (role) => authService.signInAsSampleParticipant(role),
    sendPasswordReset: (email) => authService.sendPasswordReset(email),
    resetLocalPassword: (email, newPassword) =>
      authService.resetLocalPassword(email, newPassword),
    updateProfile: async (updates) => {
      const updated = await authService.updateProfile(updates);
      refreshMembers();
      return updated;
    },
    updateMemberRole: async (targetUid, nextRole) => {
      const members = await authService.updateMemberRole(targetUid, nextRole);
      setCommitteeMembers(members);
      setHasExistingChairperson(authService.hasExistingChairperson());
    },
    getAdminPasscode: () => authService.getAdminPasscode(),
    setAdminPasscode: (passcode) => authService.setAdminPasscode(passcode),
    createMentorshipInvite: (params) => authService.createMentorshipInvite(params),
    inspectInviteToken: (token) => authService.inspectInviteToken(token),
    acceptMentorshipInvite: (payload) => authService.acceptMentorshipInvite(payload),
    listMentorshipInvites: () => authService.listMentorshipInvites(),
    listRegisteredParticipantEmails: () => authService.listRegisteredParticipantEmails(),
    signOut: () => authService.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
