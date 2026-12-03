import { AuthUser, CommitteeRole, isParticipantRole } from '../types/auth';
import {
  CycleHelpContent,
  HelpSection,
  OnboardingChecklistItem,
  UserOnboardingProgress,
} from '../types/helpFeedback';

const STORAGE_KEYS = {
  HELP_BY_CYCLE: 'wim_committee_help_cycles_v1',
  ONBOARDING: 'wim_onboarding_progress_v1',
  PORTAL_GUIDE_SEEN: 'wim_portal_quick_guide_seen_v1',
};

function buildDefaultHelpSections(cycle: string): HelpSection[] {
  return [
    {
      id: 'getting-started',
      title: '1. Getting started',
      summary: 'How roles, cycles, and privacy work across the WIM workspace.',
      roles: [
        'Chairperson',
        'Treasurer',
        'Sponsorship Officer',
        'Mentorship Lead',
        'Committee',
      ],
      body: [
        `Welcome to the Women in Mining (WIM) at Wits society workspace for the ${cycle} cycle.`,
        '• Role-scoped navigation: Each committee portfolio sees only the menus needed for its mandate. The Chairperson administers all modules; the Mentorship Lead manages Mentorship menus only; Treasurer and Sponsorship Officer focus on Sponsor documents, renewals, and reports; Committee members hold view-only oversight.',
        '• Switching cycles: Use the cycle selector at the top of Mentorship or Reports views to inspect current or historical years without overwriting past records.',
        '• First-time checklist: Open "Onboarding checklist" anytime from the top of the Help page to verify your role’s setup steps.',
      ].join('\n\n'),
    },
    {
      id: 'tracking-sponsors',
      title: '2. How sponsors are tracked',
      summary: 'Sponsor pipeline stages, tier amounts, Office diary, and document storage.',
      roles: ['Chairperson', 'Treasurer', 'Sponsorship Officer', 'Committee'],
      body: [
        'Every prospective, confirmed, or historical corporate partner lives in the Sponsors directory.',
        '• Pipeline & amounts: Track Status (Not contacted, Contacted, Meeting booked, Proposal sent, Confirmed, Declined), Sponsorship Tier, Requested vs Confirmed ZAR amount, and event alignment.',
        '• Sponsor Documents: Open any sponsor’s drawer to upload Proposals, signed MOUs, Invoices, Proof of payment, Logos, or Reports (PDF, DOCX, XLSX, PNG, JPG up to 10 MB) with version history. Check Documents → Missing documents to spot Confirmed sponsors lacking a signed MOU or Invoice.',
        '• Office diary & Funding: Record campus/company milestones in the Office diary and monitor event funding targets on the Events & Funding page.',
        '• Impact Reports & Renewals: Sponsorship Officers and the Chairperson can generate branded one-page Sponsor Impact Reports (optionally attaching the cycle Mentorship Impact Report) and manage 30/60/90-day renewal outreach on Renewals.',
      ].join('\n\n'),
    },
    {
      id: 'managing-followups',
      title: '3. Managing follow-ups',
      summary: 'Prioritising overdue sponsor outreach and logging interactions cleanly.',
      roles: ['Chairperson', 'Sponsorship Officer', 'Treasurer'],
      body: [
        'Consistent, courteous sponsor communication keeps relationships healthy across academic terms.',
        '• Follow-ups queue (Chairperson): Sponsors with a next follow-up date on or before today appear in the overdue/due queue. After emailing or calling a sponsor, log a concise outreach note and advance the Next follow-up date.',
        '• Contact masking (POPIA): Committee view-only roles see masked email/phone details until they explicitly click "Reveal contact", which is logged in the audit trail.',
        '• Renewals cadence (Sponsorship Officer & Chairperson): Prioritise Confirmed sponsors entering the 90/60/30-day renewal window before term deadlines, and attach delivered impact summaries.',
      ].join('\n\n'),
    },
    {
      id: 'running-mentorship',
      title: '4. Running the mentorship programme',
      summary: 'Applications, Code of Conduct, matching, check-ins, re-matches, and impact reports.',
      roles: ['Chairperson', 'Mentorship Lead', 'Committee'],
      body: [
        'The Mentorship module runs end-to-end from public student/mentor applications through check-ins and cycle reporting.',
        '• Applications (/application): Share the public link for mentees and mentors. Applications start in "Applied" and move through Under review, Interview needed, Approved, Waitlisted, or Rejected. Only Approved applicants can be matched.',
        '• Pairings & Suggested Matches: Create 1-to-1 or 1-to-many mentor pairings respecting the per-mentor cap. Suggested Matches highlights overlapping discipline, interests, and availability.',
        '• Check-ins & Flagged Support: Mentors and Mentees log self-service check-ins from their own portal. Any check-in with "I need help from the committee" toggled is highlighted on Mentorship Overview and Check-ins.',
        '• Sensitive Re-matching: If a pairing isn’t working, either participant or the Mentorship Lead can submit a blame-free Re-match request. Reasons stay strictly private to the Chairperson & Mentorship Lead — never shown to the partner. From the queue, pause or end the pairing (recording an outcome) and link a replacement pairing so past check-ins stay connected.',
        '• Cycle Impact Report: Generate a printable PDF summary showing consented counts, survey averages, quotes (only from opted-in participants), and breakdowns with groups smaller than 3 hidden.',
      ].join('\n\n'),
    },
    {
      id: 'privacy-and-consent',
      title: '5. Privacy and consent basics',
      summary: 'POPIA consent rules, opt-in flags, data requests, and retention schedules.',
      roles: [
        'Chairperson',
        'Treasurer',
        'Sponsorship Officer',
        'Mentorship Lead',
        'Committee',
      ],
      body: [
        'WIM operates under the Protection of Personal Information Act (POPIA) for all student, alumna, and sponsor records.',
        '• Consent gate: Every user accepts the active Privacy Notice on first sign-in (and again if the Chairperson updates the notice version). Optional consents for programme emails and anonymised impact reports default to off.',
        '• Strict role isolation: Mentors and Mentees can only ever access their own profile, their own pairing partner’s contact details, and check-ins for their pairing. Re-match reasons are hidden from partners and view-only roles.',
        '• Anonymised reporting rules: Mentorship Impact Reports exclude anyone who did not opt in to anonymised reports, hide any year/field group with fewer than 3 participants, and publish quotes only when both report consent and quote consent are true.',
        '• Data subject rights: Any user can export their personal data (JSON/CSV) or request correction/deletion via "Privacy" / "My data". The Chairperson handles requests within the 30-day statutory SLA.',
      ].join('\n\n'),
    },
    {
      id: 'handover-guide',
      title: '6. How to hand over',
      summary: 'End-of-year steps for the outgoing committee to pass WIM smoothly to successors.',
      roles: ['Chairperson', 'Treasurer', 'Sponsorship Officer', 'Mentorship Lead'],
      body: [
        'Follow this annual handover sequence before the incoming WIM Executive takes office:',
        '1. Finalise records & documents: Ensure all Confirmed sponsors have signed MOUs, Invoices, Proof of payment, and "Sent" Impact Reports uploaded for the closing cycle.',
        '2. Export backups & Impact Reports: Download the Sponsor CSV backup, bulk Sponsor Impact Reports ZIP, and the cycle Mentorship Impact Report PDF.',
        '3. Close & archive mentorship cycle: End completed pairings with outcomes, review retention candidates (unsuccessful applications >6 months, ended pairings >24 months), and archive the completed cycle in Settings.',
        '4. Rotate Chairperson passcode & roles: Update committee roles in Settings → Role Management so incoming office bearers have the correct access and outgoing officers step down cleanly.',
        '5. Update cycle handover notes: Click "Download handover pack (PDF)" on this page to save the updated guidance, checklists, and open action notes for the next committee.',
      ].join('\n\n'),
    },
    {
      id: 'common-questions',
      title: '7. Common questions',
      summary: 'Quick answers to frequent operational and portal questions.',
      roles: [
        'Chairperson',
        'Treasurer',
        'Sponsorship Officer',
        'Mentorship Lead',
        'Committee',
      ],
      body: [
        'Q: Why can’t I pair an applicant who just submitted the form?\nA: Applicants appear in Mentorship → Applications first. Complete the reviewer checklist and change their status to "Approved" so they appear in Suggested Matches.',
        'Q: Can a Mentor or Mentee see why their partner requested a re-match?\nA: No. Re-match reasons and private notes are strictly restricted to the Chairperson and Mentorship Lead.',
        'Q: Why are some years or fields missing from the Mentorship Impact Report breakdown?\nA: Under WIM’s POPIA safeguards, participants who did not opt in to anonymised reports are excluded and any demographic group with fewer than 3 participants is automatically suppressed.',
        'Q: How does a Mentor or Mentee sign in for the first time?\nA: Send them a portal invite from Mentorship → People, or share the sign-in screen where they create an account using the exact email on their approved mentorship record.',
      ].join('\n\n'),
    },
  ];
}

function buildDefaultCycleHelp(cycle: string): CycleHelpContent {
  return {
    cycle,
    sections: buildDefaultHelpSections(cycle),
    handoverNotes: `Key ${cycle} handover reminders:\n• Verify all confirmed sponsor MOUs and invoices before AGM.\n• Complete end-of-cycle mentorship pulse surveys and share the Mentorship Impact Report with tier sponsors.\n• Update the Chairperson signup passcode during executive transition.`,
    updatedAt: '2026-03-01T09:00:00.000Z',
    updatedBy: 'WIM Chairperson (Sample)',
  };
}

export const ROLE_CHECKLISTS: Record<CommitteeRole, OnboardingChecklistItem[]> = {
  Chairperson: [
    {
      id: 'chair_privacy_review',
      title: 'Review Privacy Notice, contact person & retention thresholds',
      description: 'Confirm POPIA officer contact details and retention periods in Settings.',
      route: 'settings',
    },
    {
      id: 'chair_roles_passcode',
      title: 'Verify committee roles & Chairperson signup passcode',
      description: 'Check that incoming Treasurer, Sponsorship Officer, and Mentorship Lead are assigned.',
      route: 'settings',
    },
    {
      id: 'chair_followups_check',
      title: 'Clear urgent sponsor follow-ups & privacy requests',
      description: 'Check Follow-ups and Privacy requests for any overdue SLA items.',
      route: 'followups',
    },
    {
      id: 'chair_feedback_inbox',
      title: 'Review the Feedback inbox',
      description: 'Triage any bug reports or suggestions submitted via the floating Feedback button.',
      route: 'feedback',
    },
  ],
  Treasurer: [
    {
      id: 'treas_missing_invoices',
      title: 'Check Confirmed sponsors missing Invoices or Proofs of payment',
      description: 'Use Documents → Missing documents to verify financial audit readiness.',
      route: 'documents',
    },
    {
      id: 'treas_funding_targets',
      title: 'Review Events & Funding targets',
      description: 'Compare confirmed vs requested ZAR amounts across society events.',
      route: 'events',
    },
    {
      id: 'treas_renewals',
      title: 'Monitor upcoming sponsor renewals',
      description: 'Check renewal commitments due in the next 30–90 days.',
      route: 'renewals',
    },
  ],
  'Sponsorship Officer': [
    {
      id: 'so_missing_mous',
      title: 'Audit Missing MOUs & Proposals',
      description: 'Ensure every Confirmed sponsor has a signed MOU uploaded.',
      route: 'documents',
    },
    {
      id: 'so_impact_reports',
      title: 'Prepare Sponsor Impact Reports',
      description: 'Check deliverables checklists and attach the cycle Mentorship Impact Report if helpful.',
      route: 'sponsors',
    },
    {
      id: 'so_renewals_window',
      title: 'Check the 30/60/90-day Renewals queue',
      description: 'Follow up early with returning corporate sponsors.',
      route: 'renewals',
    },
  ],
  'Mentorship Lead': [
    {
      id: 'ml_coc_eligibility',
      title: 'Review Code of Conduct & eligibility rules',
      description: 'Confirm minimum mentor criteria and Code of Conduct version in Settings.',
      route: 'settings',
    },
    {
      id: 'ml_applications',
      title: 'Review pending Mentorship Applications',
      description: 'Work through Applied and Interview needed queues to approve ready participants.',
      route: 'mentorship-applications',
    },
    {
      id: 'ml_attention_queue',
      title: 'Check "Pairings needing attention" & Re-match queue',
      description: 'Respond promptly and sensitively to flagged check-ins and re-match requests.',
      route: 'mentorship-overview',
    },
    {
      id: 'ml_quick_guide',
      title: 'Download the Mentor & Mentee Quick Guide PDF',
      description: 'Share the one-page check-in guide during cohort onboarding.',
      route: 'help',
    },
  ],
  Committee: [
    {
      id: 'comm_overview',
      title: 'Explore the Sponsor Overview & Mentorship summary',
      description: 'Understand current society funding progress and anonymised mentorship reach.',
      route: 'overview',
    },
    {
      id: 'comm_privacy',
      title: 'Review POPIA masking & Privacy Notice rules',
      description: 'Remember that revealing masked sponsor or participant contacts is audit-logged.',
      route: 'help',
    },
  ],
};

function readHelpStore(): Record<string, CycleHelpContent> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.HELP_BY_CYCLE);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeHelpStore(store: Record<string, CycleHelpContent>): void {
  window.localStorage.setItem(STORAGE_KEYS.HELP_BY_CYCLE, JSON.stringify(store));
}

function readOnboardingStore(): Record<string, UserOnboardingProgress> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ONBOARDING);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOnboardingStore(store: Record<string, UserOnboardingProgress>): void {
  window.localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(store));
}

function readPortalGuideSeenMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PORTAL_GUIDE_SEEN);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

class LocalHelpService {
  private listeners = new Set<() => void>();

  private notify(): void {
    this.listeners.forEach((cb) => cb());
  }

  subscribe(onChange: () => void): () => void {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }

  getHelpForCycle(cycle: string): CycleHelpContent {
    const store = readHelpStore();
    return store[cycle] ?? buildDefaultCycleHelp(cycle);
  }

  async updateCycleHelp(
    actor: AuthUser,
    cycle: string,
    updates: {
      sections?: HelpSection[];
      handoverNotes?: string;
    }
  ): Promise<CycleHelpContent> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can edit Committee Help content.');
    }
    const store = readHelpStore();
    const current = this.getHelpForCycle(cycle);
    const next: CycleHelpContent = {
      cycle,
      sections: updates.sections ?? current.sections,
      handoverNotes:
        updates.handoverNotes !== undefined ? updates.handoverNotes : current.handoverNotes,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    store[cycle] = next;
    writeHelpStore(store);
    this.notify();
    return next;
  }

  async resetCycleHelpToDefault(actor: AuthUser, cycle: string): Promise<CycleHelpContent> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can reset Help content.');
    }
    const store = readHelpStore();
    const def = buildDefaultCycleHelp(cycle);
    store[cycle] = def;
    writeHelpStore(store);
    this.notify();
    return def;
  }

  getChecklistForRole(role: CommitteeRole): OnboardingChecklistItem[] {
    return ROLE_CHECKLISTS[role] ?? ROLE_CHECKLISTS.Committee;
  }

  private progressKey(uid: string, role: CommitteeRole): string {
    return `${uid}::${role}`;
  }

  getOnboardingProgress(actor: AuthUser): UserOnboardingProgress | null {
    if (isParticipantRole(actor.role)) return null;
    const role = actor.role as CommitteeRole;
    const store = readOnboardingStore();
    const existing = store[this.progressKey(actor.uid, role)];
    if (existing) return existing;
    return {
      uid: actor.uid,
      role,
      completedIds: [],
      skippedForNow: false,
      dismissedOnce: false,
      updatedAt: new Date().toISOString(),
    };
  }

  shouldAutoShowOnboarding(actor: AuthUser): boolean {
    if (isParticipantRole(actor.role)) return false;
    const progress = this.getOnboardingProgress(actor);
    if (!progress) return false;
    if (progress.skippedForNow || progress.dismissedOnce) return false;
    const total = this.getChecklistForRole(progress.role).length;
    return progress.completedIds.length < total;
  }

  toggleChecklistItem(actor: AuthUser, itemId: string): UserOnboardingProgress | null {
    if (isParticipantRole(actor.role)) return null;
    const role = actor.role as CommitteeRole;
    const store = readOnboardingStore();
    const current = this.getOnboardingProgress(actor)!;
    const set = new Set(current.completedIds);
    if (set.has(itemId)) {
      set.delete(itemId);
    } else {
      set.add(itemId);
    }
    const next: UserOnboardingProgress = {
      ...current,
      completedIds: Array.from(set),
      updatedAt: new Date().toISOString(),
    };
    store[this.progressKey(actor.uid, role)] = next;
    writeOnboardingStore(store);
    this.notify();
    return next;
  }

  skipOrDismissOnboarding(actor: AuthUser, skipPermanentForNow = true): void {
    if (isParticipantRole(actor.role)) return;
    const role = actor.role as CommitteeRole;
    const store = readOnboardingStore();
    const current = this.getOnboardingProgress(actor)!;
    store[this.progressKey(actor.uid, role)] = {
      ...current,
      skippedForNow: skipPermanentForNow ? true : current.skippedForNow,
      dismissedOnce: true,
      updatedAt: new Date().toISOString(),
    };
    writeOnboardingStore(store);
    this.notify();
  }

  hasSeenPortalQuickGuide(uid: string): boolean {
    const map = readPortalGuideSeenMap();
    return Boolean(map[uid]);
  }

  markPortalQuickGuideSeen(uid: string): void {
    const map = readPortalGuideSeenMap();
    if (map[uid]) return;
    map[uid] = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEYS.PORTAL_GUIDE_SEEN, JSON.stringify(map));
    this.notify();
  }
}

export const helpService = new LocalHelpService();
