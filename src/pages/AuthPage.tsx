import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartHandshake,
  Link2,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { WimLogo } from '../components/WimLogo';
import { PrivacyFooter } from '../components/privacy/PrivacyFooter';
import { useAuth } from '../context/AuthContext';
import { isFirebaseConfigured } from '../firebase/config';
import { InviteInspectionResult } from '../services/authService';
import { COMMITTEE_ROLES, CommitteeRole, ParticipantRole } from '../types/auth';
import { navigateToPath } from '../utils/navigation';

interface AuthPageProps {
  onOpenPrivacy?: () => void;
  noticeVersion?: string;
}

type AuthMode = 'signin' | 'signup' | 'reset' | 'invite';

function extractInviteTokenFromLocation(): string {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const fromToken = searchParams.get('token');
    if (fromToken?.trim()) return fromToken.trim();

    const fromInvite = searchParams.get('invite');
    if (fromInvite?.trim()) return fromInvite.trim();

    const hash = window.location.hash || '';
    const match = hash.match(/(?:invite|token)=([^&]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]).trim();
  } catch {
    // ignore URL parsing errors
  }
  return '';
}

function clearInviteFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    url.searchParams.delete('token');
    if (url.pathname.toLowerCase() === '/invite') {
      url.pathname = '/';
    }
    if (url.hash.includes('invite=') || url.hash.includes('token=')) {
      url.hash = '';
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  } catch {
    // ignore history errors
  }
}

export function AuthPage({ onOpenPrivacy, noticeVersion }: AuthPageProps = {}) {
  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInAsSampleParticipant,
    sendPasswordReset,
    resetLocalPassword,
    inspectInviteToken,
    acceptMentorshipInvite,
    hasExistingChairperson,
  } = useAuth();
  const firebaseReady = isFirebaseConfigured();

  const [inviteToken, setInviteToken] = useState<string>(() => extractInviteTokenFromLocation());
  const [inviteInspection, setInviteInspection] = useState<InviteInspectionResult | null>(() => {
    const token = extractInviteTokenFromLocation();
    return token ? inspectInviteToken(token) : null;
  });

  const [mode, setMode] = useState<AuthMode>(() =>
    extractInviteTokenFromLocation() ? 'invite' : 'signin'
  );
  const [displayName, setDisplayName] = useState(() => {
    const token = extractInviteTokenFromLocation();
    const res = token ? inspectInviteToken(token) : null;
    return res?.invite?.fullName ?? '';
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<CommitteeRole>(
    hasExistingChairperson ? 'Committee' : 'Chairperson'
  );
  const [adminPasscode, setAdminPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleHashOrPop = () => {
      const token = extractInviteTokenFromLocation();
      if (token) {
        const res = inspectInviteToken(token);
        setInviteToken(token);
        setInviteInspection(res);
        setDisplayName(res.invite?.fullName ?? '');
        setMode('invite');
        setError('');
      }
    };
    window.addEventListener('hashchange', handleHashOrPop);
    window.addEventListener('popstate', handleHashOrPop);
    return () => {
      window.removeEventListener('hashchange', handleHashOrPop);
      window.removeEventListener('popstate', handleHashOrPop);
    };
  }, [inspectInviteToken]);

  const switchMode = (next: AuthMode) => {
    if (mode === 'invite' && next !== 'invite') {
      clearInviteFromUrl();
      setInviteToken('');
      setInviteInspection(null);
    }
    setMode(next);
    setError('');
    setResetSent(false);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInWithEmail({ email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signUpWithEmail({ displayName, email, password, role, adminPasscode });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!inviteToken) {
      setError('Invitation link is missing.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await acceptMentorshipInvite({
        token: inviteToken,
        displayName,
        password,
      });
      clearInviteFromUrl();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not activate your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (firebaseReady) {
        await sendPasswordReset(email);
        setResetSent(true);
      } else {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await resetLocalPassword(email, password);
        setResetSent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSampleParticipantSignIn = async (participantRole: ParticipantRole) => {
    setError('');
    setSubmitting(true);
    try {
      await signInAsSampleParticipant(participantRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open sample view.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[46px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-sm text-[#171315] placeholder-[#968B90] transition-all focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#FAF5F7] text-[#171315] flex flex-col">
      {/* Serene Soft Ambient Blush & Porcelain Lighting */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(65% 55% at 50% 0%, rgba(236, 185, 206, 0.38) 0%, rgba(250, 245, 247, 0) 70%), radial-gradient(50% 45% at 85% 95%, rgba(242, 205, 221, 0.35) 0%, rgba(250, 245, 247, 0) 70%)',
          }}
        />
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
      {/* Frosted White Glass Auth Sheet */}
      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[420px]"
      >
        <div className="rounded-3xl border border-white bg-white/88 p-7 sm:p-9 backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(140,45,85,0.16),0_1px_3px_rgba(23,19,21,0.04)]">
          {/* Minimal Brand Lockup */}
          <div className="flex flex-col items-center text-center">
            <WimLogo size={36} />
            <h1 className="mt-4 font-display text-xl font-semibold tracking-tight text-[#171315]">
              {mode === 'signin' && 'WIM Sponsor Tracker'}
              {mode === 'signup' && 'Create committee account'}
              {mode === 'reset' && 'Reset password'}
              {mode === 'invite' && 'Activate mentorship portal'}
            </h1>
            <p className="mt-1 text-xs text-[#665B60]">
              {mode === 'signin' && 'Women in Mining at Wits'}
              {mode === 'signup' && 'Join the Wits WIM committee workspace'}
              {mode === 'reset' &&
                (firebaseReady
                  ? 'We will send recovery instructions to your email'
                  : 'Set a new password for your WIM committee or mentorship account')}
              {mode === 'invite' && 'Accept your personal mentorship invitation'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          {mode === 'signin' || mode === 'signup' ? (
            <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#F3EAEE] p-1">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#171315] shadow-xs'
                    : 'text-[#665B60] hover:text-[#171315]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#171315] shadow-xs'
                    : 'text-[#665B60] hover:text-[#171315]'
                }`}
              >
                Create account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to sign in
            </button>
          )}

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Invite Acceptance Flow */}
          {mode === 'invite' && (
            <div className="mt-6 space-y-4">
              {!inviteInspection || inviteInspection.status !== 'valid' || !inviteInspection.invite ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {inviteInspection?.status === 'used'
                        ? 'Invitation already used'
                        : inviteInspection?.status === 'expired'
                          ? 'Invitation link expired'
                          : 'Invalid invitation link'}
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    {inviteInspection?.status === 'used'
                      ? 'This invite has already been activated. Sign in with your email and password, or reset your password if needed.'
                      : 'Please ask the WIM Chairperson or Mentorship Lead to generate a fresh mentorship invite link for your email.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="mt-2 inline-flex min-h-[38px] items-center rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
                  >
                    Go to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAcceptInvite} className="space-y-4">
                  <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#9E2556]">
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Invited as {inviteInspection.invite.role}</span>
                      </span>
                      <span className="rounded-md bg-white border border-[#EAD9E0] px-2 py-0.5 text-[11px] font-medium text-[#473E42]">
                        {inviteInspection.invite.cycle}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#665B60]">
                      Linked to your personal pairing check-in portal only.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="invite-email"
                      className="mb-1.5 block text-xs font-medium text-[#473E42]"
                    >
                      Invited email (locked)
                    </label>
                    <input
                      id="invite-email"
                      type="email"
                      value={inviteInspection.invite.email}
                      disabled
                      className={`${inputClass} opacity-75 cursor-not-allowed`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="invite-name"
                      className="mb-1.5 block text-xs font-medium text-[#473E42]"
                    >
                      Full name
                    </label>
                    <input
                      id="invite-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className={inputClass}
                      autoComplete="name"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="invite-password"
                        className="mb-1.5 block text-xs font-medium text-[#473E42]"
                      >
                        Create password
                      </label>
                      <input
                        id="invite-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 chars"
                        className={inputClass}
                        autoComplete="new-password"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="invite-confirm"
                        className="mb-1.5 block text-xs font-medium text-[#473E42]"
                      >
                        Confirm
                      </label>
                      <input
                        id="invite-confirm"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat"
                        className={inputClass}
                        autoComplete="new-password"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] transition-all hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting
                      ? 'Activating account...'
                      : `Activate ${inviteInspection.invite.role} account`}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Sign In Form */}
          {mode === 'signin' && (
            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <div>
                <label htmlFor="signin-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Email address
                </label>
                <input
                  id="signin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@students.wits.ac.za"
                  className={inputClass}
                  autoComplete="email"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="signin-password" className="text-xs font-medium text-[#473E42]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs font-medium text-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputClass} pr-10`}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#968B90] hover:text-[#171315] transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] transition-all hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          )}

          {/* Create Committee Account Form */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUp} className="mt-6 space-y-3.5">
              <div className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#665B60]">
                For WIM committee members only. Mentors and mentees receive a personal invite link
                from the Mentorship Lead or Chairperson.
              </div>

              <div>
                <label htmlFor="signup-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Full name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Samantha Mayisela"
                  className={inputClass}
                  autoComplete="name"
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@students.wits.ac.za"
                  className={inputClass}
                  autoComplete="email"
                />
              </div>

              <div>
                <label htmlFor="signup-role" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                  Role
                </label>
                <select
                  id="signup-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as CommitteeRole)}
                  className={inputClass}
                >
                  {COMMITTEE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === 'Chairperson'
                        ? 'Chairperson (Admin)'
                        : r === 'Treasurer'
                          ? 'Treasurer (Invoices & Proofs)'
                          : r === 'Sponsorship Officer'
                            ? 'Sponsorship Officer (Docs, Reports & Renewals)'
                            : r === 'Mentorship Lead'
                              ? 'Mentorship Lead (Mentorship Only)'
                              : 'Committee (View only)'}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#73666B]">
                  {role === 'Chairperson'
                    ? 'Full access to manage sponsors, documents, reports, renewals, follow-ups, office diary, events, mentorship, and roles.'
                    : role === 'Treasurer'
                      ? 'Upload and view financial sponsor documents (Invoices & Proof of payment), view renewals, and view sponsors/events.'
                      : role === 'Sponsorship Officer'
                        ? 'Upload and view Proposals & MOUs, build/export Sponsor Impact Reports, and manage renewals.'
                        : role === 'Mentorship Lead'
                          ? 'Full edit access strictly within the Mentorship menus (Overview, Applications, People, Pairings, and Check-ins).'
                          : 'View-only access to sponsors, events, documents, reports, renewals, shared updates, and mentorship summaries.'}
                </p>
              </div>

              {role === 'Chairperson' && hasExistingChairperson && (
                <div>
                  <label
                    htmlFor="signup-admin-code"
                    className="mb-1.5 block text-xs font-medium text-[#473E42]"
                  >
                    Chairperson passcode
                  </label>
                  <input
                    id="signup-admin-code"
                    type="password"
                    required
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder="Enter Chairperson passcode"
                    className={inputClass}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-password"
                    className="mb-1.5 block text-xs font-medium text-[#473E42]"
                  >
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 chars"
                    className={inputClass}
                    autoComplete="new-password"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm"
                    className="mb-1.5 block text-xs font-medium text-[#473E42]"
                  >
                    Confirm
                  </label>
                  <input
                    id="signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className={inputClass}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] transition-all hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            </form>
          )}

          {/* Reset Password Form */}
          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
              {resetSent ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{firebaseReady ? 'Reset instructions sent' : 'Password updated'}</span>
                  </div>
                  <p>
                    {firebaseReady
                      ? `If an account exists for ${email}, a password reset link has been sent.`
                      : `Password updated for ${email}. You can now sign in with your new password.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="mt-1 inline-flex min-h-[36px] items-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    Return to sign in
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="mb-1.5 block text-xs font-medium text-[#473E42]"
                    >
                      Email address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@students.wits.ac.za"
                      className={inputClass}
                      autoComplete="email"
                    />
                  </div>

                  {!firebaseReady && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="reset-new-password"
                          className="mb-1.5 block text-xs font-medium text-[#473E42]"
                        >
                          New password
                        </label>
                        <input
                          id="reset-new-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min. 6 chars"
                          className={inputClass}
                          autoComplete="new-password"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reset-confirm-password"
                          className="mb-1.5 block text-xs font-medium text-[#473E42]"
                        >
                          Confirm
                        </label>
                        <input
                          id="reset-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat"
                          className={inputClass}
                          autoComplete="new-password"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] transition-all hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting
                      ? 'Updating...'
                      : firebaseReady
                        ? 'Send reset link'
                        : 'Update password'}
                  </button>
                </>
              )}
            </form>
          )}

          {/* Secondary Entry */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#EFE2E8]" />
                <span className="text-xs text-[#968B90]">or</span>
                <div className="h-px flex-1 bg-[#EFE2E8]" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[46px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2.5 text-sm font-medium text-[#171315] transition-colors hover:border-[#D9B8C6] hover:bg-[#FAF6F8] disabled:opacity-60 cursor-pointer"
              >
                {firebaseReady ? 'Continue with Google' : 'Continue as Chairperson (Admin)'}
              </button>

              {!firebaseReady && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSampleParticipantSignIn('Mentor')}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] hover:bg-[#FAF6F8] transition-colors cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                    <span>Sample Mentor</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSampleParticipantSignIn('Mentee')}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] hover:bg-[#FAF6F8] transition-colors cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                    <span>Sample Mentee</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigateToPath('/application')}
                className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF6F8] px-4 py-2 text-xs font-medium text-[#9E2556] hover:bg-[#FDF0F5] transition-colors cursor-pointer"
              >
                <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply for Mentorship (Mentor / Mentee)</span>
              </button>
            </div>
          )}
        </div>
      </motion.main>
      </div>

      <PrivacyFooter
        onOpenPrivacy={onOpenPrivacy ?? (() => navigateToPath('/privacy'))}
        noticeVersion={noticeVersion}
        className="relative z-10"
      />
    </div>
  );
}

