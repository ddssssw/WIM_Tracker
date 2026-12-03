import {
  CheckInChannel,
  CHECKIN_CHANNELS,
  MentorshipApplication,
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPerson,
  MentorshipPersonStatus,
  MentorshipRole,
  PairingStatus,
  PERSON_STATUSES,
  PAIRING_STATUSES,
} from '../types/mentorship';
import { formatDisplayDate, getDaysFromToday, getTodayIsoDate } from './formatters';

export interface SuggestedMatch {
  mentor: MentorshipPerson;
  mentee: MentorshipPerson;
  score: number;
  sharedField: boolean;
  sharedInterests: string[];
  reasons: string[];
  mentorCurrentCount: number;
  maxMenteesPerMentor: number;
  wouldExceedCapacity: boolean;
}

export interface PairingOverdueInfo {
  lastCheckInDate: string | null;
  referenceDate: string;
  daysSinceLast: number;
  isOverdue: boolean;
  hasNeverCheckedIn: boolean;
}

export function normalizeTextToken(value: string): string {
  return value.trim().toLowerCase();
}

export function parseInterestsInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

/**
 * Redacts personal/sensitive fields when the current committee member does not have
 * Mentorship Lead or Chairperson access. Mirrors the future Firestore `/private/details` rule.
 */
export function redactPersonPersonalDetails(
  person: MentorshipPerson,
  canViewPersonal: boolean
): MentorshipPerson {
  if (canViewPersonal) return person;
  return {
    ...person,
    email: '',
    phone: '',
    studentNumber: '',
    linkedInUrl: '',
    goals: '',
    notes: '',
  };
}

/**
 * Redacts personal contact & review note details on applications for non-editorial Committee roles.
 */
export function redactApplicationPersonalDetails(
  application: MentorshipApplication,
  canViewPersonal: boolean
): MentorshipApplication {
  if (canViewPersonal) return application;
  return {
    ...application,
    email: '',
    phone: '',
    studentNumber: '',
    linkedInUrl: '',
    goals: '',
    whyMentor: '',
    reviewerNotes: '',
  };
}

/**
 * Determines whether a Person is Approved and eligible to be placed into a mentorship pairing.
 */
export function isPersonApprovedForPairing(
  person: MentorshipPerson,
  applications: MentorshipApplication[] = []
): boolean {
  if (person.status === 'withdrawn') return false;
  const linkedApp =
    (person.applicationId
      ? applications.find((a) => a.id === person.applicationId)
      : undefined) ??
    applications.find(
      (a) =>
        a.personId === person.id ||
        (a.cycle === person.cycle &&
          a.email.trim().toLowerCase() === person.email.trim().toLowerCase() &&
          a.role === person.role)
    );

  if (linkedApp) {
    return linkedApp.status === 'Approved';
  }
  if (person.approvalStatus) {
    return person.approvalStatus === 'Approved';
  }
  return person.status === 'active' || person.status === 'unmatched';
}

export function buildDecisionEmailDraft(params: {
  applicantName: string;
  role: MentorshipRole;
  decision: 'Rejected' | 'Waitlisted';
  cycle: string;
  senderName: string;
}): { subject: string; body: string } {
  const roleLabel = params.role === 'mentor' ? 'mentor' : 'mentee';
  if (params.decision === 'Waitlisted') {
    return {
      subject: `WIM Mentorship Programme (${params.cycle}) — Application Update`,
      body: [
        `Dear ${params.applicantName},`,
        '',
        `Thank you for applying to join the Women in Mining (WIM) at Wits ${params.cycle} Mentorship Programme as a ${roleLabel}.`,
        '',
        `Due to high interest and current mentor/mentee matching capacity, your application has been placed on our ${params.cycle} waitlist. Should a suitable space become available, the committee will reach out directly with next steps.`,
        '',
        'We appreciate your willingness to be part of the WIM community.',
        '',
        'Warm regards,',
        params.senderName,
        'Women in Mining (WIM) · University of the Witwatersrand',
      ].join('\n'),
    };
  }

  return {
    subject: `WIM Mentorship Programme (${params.cycle}) — Application Outcome`,
    body: [
      `Dear ${params.applicantName},`,
      '',
      `Thank you for taking the time to apply for the Women in Mining (WIM) at Wits ${params.cycle} Mentorship Programme as a ${roleLabel}.`,
      '',
      'After careful review against our programme eligibility guidelines and cohort capacity, we are unfortunately unable to place you in this cycle.',
      '',
      'We encourage you to stay connected with WIM events and consider applying again in the next cycle.',
      '',
      'Warm regards,',
      params.senderName,
      'Women in Mining (WIM) · University of the Witwatersrand',
    ].join('\n'),
  };
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const query = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(email.trim())}?${query
    .toString()
    .replace(/\+/g, '%20')}`;
}

export function formatDateTimeDisplay(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Computes active mentee counts per mentor ID for a given cycle.
 */
export function getMentorActiveMenteeCounts(
  pairings: MentorshipPairing[],
  cycle: string
): Map<string, number> {
  const counts = new Map<string, Set<string>>();
  for (const pairing of pairings) {
    if (pairing.cycle !== cycle || pairing.status !== 'active') continue;
    const existing = counts.get(pairing.mentorId) ?? new Set<string>();
    for (const menteeId of pairing.menteeIds) {
      existing.add(menteeId);
    }
    counts.set(pairing.mentorId, existing);
  }
  const result = new Map<string, number>();
  counts.forEach((set, mentorId) => result.set(mentorId, set.size));
  return result;
}

/**
 * Ranks unmatched/applied mentees against available mentors by shared field & interests,
 * with explicit reasons and mentor capacity warnings.
 */
export function computeSuggestedMatches(
  people: MentorshipPerson[],
  pairings: MentorshipPairing[],
  cycle: string,
  maxMenteesPerMentor: number,
  applications: MentorshipApplication[] = []
): SuggestedMatch[] {
  const cyclePeople = people.filter((p) => p.cycle === cycle);
  const activePairedMenteeIds = new Set<string>();

  for (const pairing of pairings) {
    if (pairing.cycle === cycle && pairing.status === 'active') {
      pairing.menteeIds.forEach((id) => activePairedMenteeIds.add(id));
    }
  }

  const mentorCounts = getMentorActiveMenteeCounts(pairings, cycle);

  const candidateMentees = cyclePeople.filter(
    (p) =>
      p.role === 'mentee' &&
      isPersonApprovedForPairing(p, applications) &&
      !activePairedMenteeIds.has(p.id)
  );

  const availableMentors = cyclePeople.filter(
    (p) => p.role === 'mentor' && isPersonApprovedForPairing(p, applications)
  );

  const suggestions: SuggestedMatch[] = [];

  for (const mentee of candidateMentees) {
    const menteeField = normalizeTextToken(mentee.fieldDiscipline);
    const menteeInterests = new Map(
      mentee.interests.map((interest) => [normalizeTextToken(interest), interest])
    );

    let bestForMentee: SuggestedMatch[] = [];

    for (const mentor of availableMentors) {
      const mentorField = normalizeTextToken(mentor.fieldDiscipline);
      const mentorCurrentCount = mentorCounts.get(mentor.id) ?? 0;
      const wouldExceedCapacity = mentorCurrentCount >= maxMenteesPerMentor;

      let score = 0;
      const reasons: string[] = [];

      const exactField = Boolean(menteeField && mentorField && menteeField === mentorField);
      const partialField =
        !exactField &&
        Boolean(
          menteeField &&
            mentorField &&
            (menteeField.includes(mentorField) || mentorField.includes(menteeField))
        );

      if (exactField) {
        score += 45;
        reasons.push(`Shared field: ${mentor.fieldDiscipline}`);
      } else if (partialField) {
        score += 22;
        reasons.push(`Related discipline: ${mentor.fieldDiscipline}`);
      }

      const sharedInterests: string[] = [];
      for (const mInterest of mentor.interests) {
        const key = normalizeTextToken(mInterest);
        if (menteeInterests.has(key)) {
          sharedInterests.push(mInterest);
        } else {
          // Check partial overlap for multi-word interests
          for (const [menteeKey, menteeLabel] of menteeInterests.entries()) {
            if (
              key.length > 3 &&
              menteeKey.length > 3 &&
              (key.includes(menteeKey) || menteeKey.includes(key))
            ) {
              sharedInterests.push(menteeLabel);
              break;
            }
          }
        }
      }

      const uniqueSharedInterests = Array.from(new Set(sharedInterests));
      if (uniqueSharedInterests.length > 0) {
        score += uniqueSharedInterests.length * 20;
        reasons.push(`Shared interests: ${uniqueSharedInterests.join(', ')}`);
      }

      if (
        mentor.availability &&
        mentee.availability &&
        normalizeTextToken(mentor.availability) === normalizeTextToken(mentee.availability)
      ) {
        score += 8;
        reasons.push(`Matching availability (${mentor.availability})`);
      }

      if (!wouldExceedCapacity) {
        if (mentorCurrentCount === 0) {
          score += 10;
        }
        reasons.push(
          `Available capacity (${mentorCurrentCount}/${maxMenteesPerMentor} mentees)`
        );
      } else {
        score -= 18;
        reasons.push(
          `At capacity (${mentorCurrentCount}/${maxMenteesPerMentor} mentees)`
        );
      }

      if (exactField || partialField || uniqueSharedInterests.length > 0) {
        bestForMentee.push({
          mentor,
          mentee,
          score,
          sharedField: exactField || partialField,
          sharedInterests: uniqueSharedInterests,
          reasons,
          mentorCurrentCount,
          maxMenteesPerMentor,
          wouldExceedCapacity,
        });
      }
    }

    // Fallback if no field/interest overlap exists so unmatched mentees still see open mentors
    if (bestForMentee.length === 0 && availableMentors.length > 0) {
      for (const mentor of availableMentors) {
        const mentorCurrentCount = mentorCounts.get(mentor.id) ?? 0;
        const wouldExceedCapacity = mentorCurrentCount >= maxMenteesPerMentor;
        bestForMentee.push({
          mentor,
          mentee,
          score: wouldExceedCapacity ? 1 : 10,
          sharedField: false,
          sharedInterests: [],
          reasons: [
            mentor.fieldDiscipline ? `Mentor field: ${mentor.fieldDiscipline}` : 'Available mentor',
            wouldExceedCapacity
              ? `At capacity (${mentorCurrentCount}/${maxMenteesPerMentor} mentees)`
              : `Open capacity (${mentorCurrentCount}/${maxMenteesPerMentor} mentees)`,
          ],
          mentorCurrentCount,
          maxMenteesPerMentor,
          wouldExceedCapacity,
        });
      }
    }

    bestForMentee.sort((a, b) => b.score - a.score);
    suggestions.push(...bestForMentee.slice(0, 2));
  }

  return suggestions.sort((a, b) => {
    if (a.wouldExceedCapacity !== b.wouldExceedCapacity) {
      return a.wouldExceedCapacity ? 1 : -1;
    }
    return b.score - a.score;
  });
}

export function getPairingLastCheckIn(
  pairingId: string,
  checkIns: MentorshipCheckIn[]
): MentorshipCheckIn | null {
  const list = checkIns
    .filter((c) => c.pairingId === pairingId)
    .sort((a, b) => b.date.localeCompare(a.date));
  return list[0] ?? null;
}

export function getPairingOverdueStatus(
  pairing: MentorshipPairing,
  checkIns: MentorshipCheckIn[],
  overdueDaysThreshold: number,
  today: string = getTodayIsoDate()
): PairingOverdueInfo {
  const latest = getPairingLastCheckIn(pairing.id, checkIns);
  const referenceDate = latest?.date || pairing.startDate || today;
  const daysSinceLast = Math.max(0, getDaysFromToday(referenceDate, today));
  const isOverdue = pairing.status === 'active' && daysSinceLast >= overdueDaysThreshold;

  return {
    lastCheckInDate: latest?.date ?? null,
    referenceDate,
    daysSinceLast,
    isOverdue,
    hasNeverCheckedIn: !latest,
  };
}

export function formatPairingLabel(
  pairing: MentorshipPairing,
  peopleById: Map<string, MentorshipPerson>
): { mentorName: string; menteeNames: string[]; fullLabel: string } {
  const mentorName = peopleById.get(pairing.mentorId)?.fullName ?? 'Unknown mentor';
  const menteeNames = pairing.menteeIds.map(
    (id) => peopleById.get(id)?.fullName ?? 'Unknown mentee'
  );
  const menteeSummary = menteeNames.length > 0 ? menteeNames.join(', ') : 'No mentees assigned';
  return {
    mentorName,
    menteeNames,
    fullLabel: `${mentorName} → ${menteeSummary}`,
  };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generates and downloads an .ics calendar reminder for a pairing's next mentorship check-in.
 */
export function downloadCheckInIcs(params: {
  id: string;
  nextCheckInDate: string;
  mentorName: string;
  menteeNames: string[];
  cycle: string;
  note?: string;
}): void {
  if (!params.nextCheckInDate) return;

  const dateCompact = params.nextCheckInDate.replace(/-/g, '');
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const menteesLabel = params.menteeNames.join(', ') || 'Mentee';
  const summary = `WIM Mentorship Check-in: ${params.mentorName} & ${menteesLabel}`;

  const detailLines = [
    `Programme Cycle: ${params.cycle}`,
    `Mentor: ${params.mentorName}`,
    `Mentee(s): ${menteesLabel}`,
    `Scheduled Date: ${formatDisplayDate(params.nextCheckInDate)}`,
    params.note ? `Notes: ${params.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WIM Sponsor Tracker//Wits Mentorship//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:wim-mentorship-${params.id}-${dateCompact}@wimwits`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dateCompact}T100000`,
    `DTEND:${dateCompact}T103000`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(detailLines)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = params.mentorName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.setAttribute(
    'download',
    `wim-mentorship-checkin-${slug || 'pairing'}-${params.nextCheckInDate}.ics`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

import { shiftIsoDate } from './formatters';

export type CheckInCadenceStatus = 'on_time' | 'due_soon' | 'overdue';

export interface CheckInCadenceSummary {
  status: CheckInCadenceStatus;
  label: 'On time' | 'Due soon' | 'Overdue';
  lastCheckInDate: string | null;
  nextCheckInDate: string;
  daysSinceLast: number;
  daysUntilNext: number;
}

/**
 * Evaluates whether a pairing's check-in cadence is On time, Due soon, or Overdue
 * using the configured interval (default 30 days) and any scheduled nextCheckInDate.
 */
export function getCheckInCadenceStatus(
  pairing: MentorshipPairing,
  checkIns: MentorshipCheckIn[],
  overdueDaysThreshold: number,
  today: string = getTodayIsoDate()
): CheckInCadenceSummary {
  const latest = getPairingLastCheckIn(pairing.id, checkIns);
  const lastCheckInDate = latest?.date ?? null;
  const referenceDate = lastCheckInDate || pairing.startDate || today;
  const daysSinceLast = Math.max(0, getDaysFromToday(referenceDate, today));
  const nextCheckInDate =
    latest?.nextCheckInDate || shiftIsoDate(referenceDate, overdueDaysThreshold);
  const daysUntilNext = -getDaysFromToday(nextCheckInDate, today);

  const isOverdue =
    pairing.status === 'active' &&
    (daysSinceLast >= overdueDaysThreshold || daysUntilNext < 0);

  if (isOverdue) {
    return {
      status: 'overdue',
      label: 'Overdue',
      lastCheckInDate,
      nextCheckInDate,
      daysSinceLast,
      daysUntilNext,
    };
  }

  const dueSoonWindow = Math.max(1, overdueDaysThreshold - 7);
  const isDueSoon =
    pairing.status === 'active' &&
    (daysUntilNext <= 7 || daysSinceLast >= dueSoonWindow);

  if (isDueSoon) {
    return {
      status: 'due_soon',
      label: 'Due soon',
      lastCheckInDate,
      nextCheckInDate,
      daysSinceLast,
      daysUntilNext,
    };
  }

  return {
    status: 'on_time',
    label: 'On time',
    lastCheckInDate,
    nextCheckInDate,
    daysSinceLast,
    daysUntilNext,
  };
}

/**
 * Builds a pre-filled mailto: reminder link for Mentorship Lead / Chairperson to nudge overdue pairs.
 */
export function buildOverdueReminderMailtoUrl(params: {
  mentor: MentorshipPerson | undefined;
  mentees: MentorshipPerson[];
  cycle: string;
  daysSinceLast: number;
  overdueDaysThreshold: number;
  senderName: string;
}): string {
  const recipients = [
    params.mentor?.email,
    ...params.mentees.map((m) => m.email),
  ]
    .map((e) => (e ?? '').trim())
    .filter(Boolean);

  const mentorName = params.mentor?.fullName || 'Mentor';
  const menteeNames = params.mentees.map((m) => m.fullName).join(', ') || 'Mentee';

  const subject = `WIM Mentorship Check-in Reminder (${params.cycle})`;
  const body = [
    `Hi ${mentorName} and ${menteeNames},`,
    '',
    `This is a gentle check-in reminder from Women in Mining at Wits for the ${params.cycle} Mentorship Programme.`,
    `It has been ${params.daysSinceLast} days since your last recorded check-in (our programme cadence is every ${params.overdueDaysThreshold} days).`,
    '',
    'When you next catch up (in person, by call, or on WhatsApp), please log a quick note in the WIM Mentorship Check-in Portal—or reply to let us know if you need any support from the committee.',
    '',
    'Warm regards,',
    params.senderName,
    'Women in Mining (WIM) · University of the Witwatersrand',
  ].join('\n');

  const query = new URLSearchParams({ subject, body });
  return `mailto:${recipients.map(encodeURIComponent).join(',')}?${query
    .toString()
    .replace(/\+/g, '%20')}`;
}

export function parseMentorshipRole(raw: string): {
  valid: boolean;
  role: MentorshipRole;
  error?: string;
} {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, role: 'mentee', error: 'Missing role (mentor or mentee)' };
  }
  if (normalized === 'mentor' || normalized === 'mentors') {
    return { valid: true, role: 'mentor' };
  }
  if (normalized === 'mentee' || normalized === 'mentees' || normalized === 'student') {
    return { valid: true, role: 'mentee' };
  }
  return {
    valid: false,
    role: 'mentee',
    error: `Unknown role "${raw.trim()}" (expected mentor or mentee)`,
  };
}

export function parsePersonStatus(raw: string): {
  valid: boolean;
  status: MentorshipPersonStatus;
  error?: string;
} {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return { valid: true, status: 'applied' };
  const exact = PERSON_STATUSES.find((s) => s === normalized);
  if (exact) return { valid: true, status: exact };
  const synonyms: Record<string, MentorshipPersonStatus> = {
    matched: 'active',
    paired: 'active',
    pending: 'applied',
    applicant: 'applied',
    waiting: 'unmatched',
    inactive: 'withdrawn',
    dropped: 'withdrawn',
  };
  if (synonyms[normalized]) return { valid: true, status: synonyms[normalized] };
  return {
    valid: false,
    status: 'applied',
    error: `Unknown person status "${raw.trim()}"`,
  };
}

export function parsePairingStatus(raw: string): {
  valid: boolean;
  status: PairingStatus;
  error?: string;
} {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return { valid: true, status: 'active' };
  const exact = PAIRING_STATUSES.find((s) => s === normalized);
  if (exact) return { valid: true, status: exact };
  if (normalized === 'completed' || normalized === 'closed') {
    return { valid: true, status: 'ended' };
  }
  if (normalized === 'on hold' || normalized === 'hold') {
    return { valid: true, status: 'paused' };
  }
  return {
    valid: false,
    status: 'active',
    error: `Unknown pairing status "${raw.trim()}"`,
  };
}

export function parseCheckInChannel(raw: string): CheckInChannel {
  const normalized = raw.trim().toLowerCase();
  const exact = CHECKIN_CHANNELS.find((c) => c.toLowerCase() === normalized);
  return exact ?? 'other';
}
