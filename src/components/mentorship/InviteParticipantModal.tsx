import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Mail, X } from 'lucide-react';
import { MentorshipInvite, ParticipantRole } from '../../types/auth';
import { MentorshipPerson } from '../../types/mentorship';

interface InviteParticipantModalProps {
  person: MentorshipPerson | null;
  onCreateInvite: (params: {
    personId: string;
    email: string;
    fullName: string;
    role: ParticipantRole;
    cycle: string;
  }) => Promise<MentorshipInvite>;
  onClose: () => void;
}

export function InviteParticipantModal({
  person,
  onCreateInvite,
  onClose,
}: InviteParticipantModalProps) {
  const [invite, setInvite] = useState<MentorshipInvite | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInvite(null);
    setError('');
    setCopied(false);
  }, [person]);

  if (!person) return null;

  const participantRole: ParticipantRole = person.role === 'mentor' ? 'Mentor' : 'Mentee';
  const inviteUrl = invite
    ? `${window.location.origin}/invite?token=${encodeURIComponent(invite.token)}`
    : '';

  const handleGenerate = async () => {
    setError('');
    setLoading(true);
    try {
      const created = await onCreateInvite({
        personId: person.id,
        email: person.email,
        fullName: person.fullName,
        role: participantRole,
        cycle: person.cycle,
      });
      setInvite(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate invitation link.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setError('Copy failed — please select and copy the invite link manually.');
    }
  };

  const mailtoSubject = `You're invited to WIM Mentorship Check-ins (${person.cycle})`;
  const mailtoBody = [
    `Hi ${person.fullName},`,
    '',
    `You have been invited as a ${participantRole} in the Women in Mining (WIM) at Wits Mentorship Programme (${person.cycle}).`,
    '',
    'Use this personal one-time link to set your password and open your check-in portal:',
    inviteUrl,
    '',
    'This link is tied to your email address and expires in 7 days.',
    '',
    'Warm regards,',
    'WIM Mentorship Committee · Wits',
  ].join('\n');

  const mailtoHref = inviteUrl
    ? `mailto:${encodeURIComponent(person.email)}?${new URLSearchParams({
        subject: mailtoSubject,
        body: mailtoBody,
      })
        .toString()
        .replace(/\+/g, '%20')}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/25 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#EFE2E8] bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="invite-modal-title" className="font-display text-base font-semibold text-[#171315]">
              Invite {person.fullName}
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Create a one-time {participantRole} portal link for {person.email}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close invite modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 text-xs text-[#473E42] space-y-1">
          <p>
            <span className="font-medium text-[#73666B]">Portal role:</span>{' '}
            <strong className="text-[#171315]">{participantRole}</strong> (scoped to own pairing
            only)
          </p>
          <p>
            <span className="font-medium text-[#73666B]">Linked email:</span>{' '}
            <strong className="text-[#171315]">{person.email || 'Missing email'}</strong>
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {error}
          </div>
        )}

        {!invite ? (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#473E42] hover:bg-[#FAF6F8] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading || !person.email.trim()}
              onClick={() => void handleGenerate()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Generating link...' : 'Generate invite link'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="generated-invite-link"
                className="mb-1.5 block text-xs font-medium text-[#473E42]"
              >
                One-time sign-up link (expires in 7 days)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="generated-invite-link"
                  type="text"
                  readOnly
                  value={inviteUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-2 font-mono text-[11px] text-[#171315] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={mailtoHref}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Send via email</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#473E42] hover:bg-[#FAF6F8] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
