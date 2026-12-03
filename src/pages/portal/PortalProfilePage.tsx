import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { MentorshipPerson, OwnProfileUpdateInput } from '../../types/mentorship';

interface PortalProfilePageProps {
  person: MentorshipPerson | null;
  onSaveProfile: (updates: OwnProfileUpdateInput) => Promise<void>;
}

export function PortalProfilePage({ person, onSaveProfile }: PortalProfilePageProps) {
  const [fullName, setFullName] = useState(person?.fullName ?? '');
  const [email, setEmail] = useState(person?.email ?? '');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [interestsText, setInterestsText] = useState((person?.interests ?? []).join(', '));
  const [availability, setAvailability] = useState(person?.availability ?? '');
  const [goals, setGoals] = useState(person?.goals ?? '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!person) return;
    setFullName(person.fullName);
    setEmail(person.email);
    setPhone(person.phone ?? '');
    setInterestsText(person.interests.join(', '));
    setAvailability(person.availability);
    setGoals(person.goals);
  }, [person]);

  if (!person) {
    return (
      <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-6 text-center text-xs text-[#665B60]">
        No mentorship profile linked to this account.
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);
    setSaving(true);

    try {
      const interests = interestsText
        .split(/[,;]/)
        .map((t) => t.trim())
        .filter(Boolean);

      await onSaveProfile({
        fullName,
        email,
        phone,
        interests,
        availability,
        goals,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-[#EFE2E8] bg-white/92 p-5 sm:p-7 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_16px_36px_-18px_rgba(140,45,85,0.12)] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-lg font-semibold text-[#171315]">My mentorship profile</h1>
          <p className="mt-0.5 text-xs text-[#73666B]">
            Update your contact details, interests, availability, and goals.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="rounded-md border border-[#EFE2E8] bg-[#FAF6F8] px-2 py-0.5 font-medium capitalize text-[#473E42]">
            {person.role}
          </span>
          <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 font-medium text-[#9E2556]">
            {person.cycle}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Profile updated.</span>
        </div>
      )}

      <div className="rounded-2xl border border-[#F3E6EC] bg-[#FAF6F8] px-4 py-3 text-xs text-[#473E42] flex flex-wrap gap-x-4 gap-y-1">
        <span>
          <strong className="text-[#73666B] font-medium">Field:</strong>{' '}
          {person.fieldDiscipline || 'Unspecified'}
        </span>
        <span>
          <strong className="text-[#73666B] font-medium">Year / Role:</strong>{' '}
          {person.yearOfStudy || 'Unspecified'}
        </span>
        <span>
          <strong className="text-[#73666B] font-medium">Status:</strong>{' '}
          <span className="capitalize">{person.status}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="portal-prof-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
            Full name
          </label>
          <input
            id="portal-prof-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="portal-prof-phone" className="mb-1.5 block text-xs font-medium text-[#473E42]">
            Phone / WhatsApp number
          </label>
          <input
            id="portal-prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+27 82 000 0000"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="portal-prof-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
          Email address
        </label>
        <input
          id="portal-prof-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="portal-prof-interests"
          className="mb-1.5 block text-xs font-medium text-[#473E42]"
        >
          Interests (comma separated)
        </label>
        <input
          id="portal-prof-interests"
          type="text"
          value={interestsText}
          onChange={(e) => setInterestsText(e.target.value)}
          placeholder="Mine planning, graduate interviews, ESG"
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="portal-prof-availability"
          className="mb-1.5 block text-xs font-medium text-[#473E42]"
        >
          Availability
        </label>
        <input
          id="portal-prof-availability"
          type="text"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          placeholder="Weekday evenings or Friday mornings"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="portal-prof-goals" className="mb-1.5 block text-xs font-medium text-[#473E42]">
          Mentorship goals
        </label>
        <textarea
          id="portal-prof-goals"
          rows={3}
          value={goals}
          onChange={(e) => setGoals(e.target.value)}
          placeholder="What do you hope to achieve this cycle?"
          className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full min-h-[46px] rounded-xl bg-[#B83268] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] hover:bg-[#9E2556] disabled:opacity-60 transition-all cursor-pointer"
      >
        {saving ? 'Saving changes...' : 'Save profile'}
      </button>
    </form>
  );
}
