import { AuthUser, isParticipantRole } from '../types/auth';
import {
  DataSubjectRequest,
  DataSubjectRequestHistoryEntry,
  DataSubjectRequestStatus,
  DataSubjectRequestType,
  PiiRevealAuditEntry,
  PiiRevealTargetType,
  PrivacyNoticeConfig,
  RetentionCandidate,
  RetentionSettings,
  UserConsentRecord,
} from '../types/privacy';
import { Sponsor } from '../types/sponsor';
import { generateId, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';
import { computeDueDateIso, monthsBetween } from '../utils/privacy';
import { authService } from './authService';
import { mentorshipRepository } from './mentorshipRepository';
import { sponsorRepository } from './sponsorRepository';

const STORAGE_KEYS = {
  NOTICE: 'wim_privacy_notice_v1',
  CONSENTS: 'wim_privacy_consents_v1',
  REQUESTS: 'wim_privacy_requests_v1',
  RETENTION: 'wim_privacy_retention_v1',
  AUDIT_LOGS: 'wim_privacy_audit_logs_v1',
};

export const DEFAULT_PRIVACY_NOTICE_TEXT = [
  'WOMEN IN MINING (WIM) AT WITS — POPIA PRIVACY NOTICE (DRAFT)',
  '',
  '1. Who We Are',
  'Women in Mining (WIM) at Wits is a student-led sub-society operating within the School of Mining Engineering (SMES) at the University of the Witwatersrand. For the purposes of the Protection of Personal Information Act, 2013 (POPIA), WIM processes personal information solely for society administration, sponsorship coordination, and student mentorship.',
  '',
  '2. Personal Information We Collect',
  '• Mentorship Applicants & Participants: full name, email address, phone number, student number (mentees), year of study or employer/job title, discipline, LinkedIn profile URL (optional for mentors), availability, mentorship goals, pairing records, and session check-in notes.',
  '• Sponsor Contacts: company name, contact person name, work email address, work telephone number, role/title, and sponsorship outreach logs.',
  '• Account & Consent Records: sign-in role, Privacy Notice & Code of Conduct acceptance timestamps, communication preferences, and data subject request logs.',
  '',
  '3. Why We Collect It',
  'We process this information to coordinate corporate sponsorships for student events, assess mentorship applications against eligibility criteria, match mentors and mentees safely, monitor check-in wellbeing, and maintain accountability records.',
  '',
  '4. Who Can See Your Information (Role-Based Access)',
  '• Chairperson (Admin): Full administrative access across sponsorships, mentorship, privacy requests, and retention governance.',
  '• Mentorship Lead: Full operational access to Mentorship applications, people, pairings, and check-ins; view-only access elsewhere.',
  '• Committee Members: View-only access. Contact details (email and phone numbers) are masked by default; revealing a contact is logged for audit purposes.',
  '• Mentors & Mentees: Strictly scoped to your own profile, your own pairing partner’s contact details, and check-ins belonging to your pairing. Check-in notes are shared between you, your pairing partner, the Mentorship Lead, and the Chairperson.',
  '',
  '5. How Long We Keep Information (Retention)',
  'Unless an earlier deletion or anonymisation request is approved, WIM applies default retention periods of: 6 months for unsuccessful mentorship applications, 2 years (24 months) for ended pairings and their check-in notes, and 3 years (36 months) for inactive sponsor contacts. Anonymised statistical counts may be retained for annual society reporting.',
  '',
  '6. Your Rights Under POPIA',
  'You have the right to access a copy of the personal information WIM holds about you, request correction of inaccurate records, object to optional communications or anonymised reporting, or request deletion/anonymisation of your personal details. Use the "My data" or "Privacy" page in the app at any time, or contact our privacy lead below.',
].join('\n');

export const DEFAULT_PRIVACY_NOTICE: PrivacyNoticeConfig = {
  version: 'v1.0',
  text: DEFAULT_PRIVACY_NOTICE_TEXT,
  contactName: 'WIM POPIA Information Officer (Sample)',
  contactEmail: 'wim-privacy.sample@example.invalid',
  contactDetails:
    'WIM Office, Chamber of Mines Building, School of Mining Engineering (SMES), University of the Witwatersrand',
  lastUpdated: '2026-03-01',
  updatedBy: 'WIM Chairperson (Sample)',
};

export const DEFAULT_RETENTION_SETTINGS: RetentionSettings = {
  unsuccessfulApplicationsMonths: 6,
  endedPairingsMonths: 24,
  inactiveSponsorsMonths: 36,
};

function buildSeedRequests(): DataSubjectRequest[] {
  const today = getTodayIsoDate();
  const created34DaysAgo = `${shiftIsoDate(today, -34)}T09:15:00.000Z`;
  const created9DaysAgo = `${shiftIsoDate(today, -9)}T14:20:00.000Z`;
  const created25DaysAgo = `${shiftIsoDate(today, -25)}T11:05:00.000Z`;
  const updated20DaysAgo = `${shiftIsoDate(today, -20)}T16:40:00.000Z`;

  return [
    {
      id: 'dsr_sample_overdue',
      requesterUid: 'uid_sample_req_1',
      requesterName: 'Lindiwe Khumalo (Sample)',
      requesterEmail: 'lindiwe.khumalo.sample@example.invalid',
      requesterRole: 'Mentee',
      type: 'deletion',
      details:
        'Please delete my contact phone number and notes from last year’s mentorship intake as I have completed my degree.',
      createdAt: created34DaysAgo,
      dueDate: computeDueDateIso(created34DaysAgo, 30),
      status: 'Open',
      notes: '',
      statusHistory: [
        {
          id: 'dsrh_1',
          toStatus: 'Open',
          changedByUid: 'uid_sample_req_1',
          changedByName: 'Lindiwe Khumalo (Sample)',
          changedAt: created34DaysAgo,
          note: 'Request submitted by data subject.',
        },
      ],
      updatedAt: created34DaysAgo,
    },
    {
      id: 'dsr_sample_in_progress',
      requesterUid: 'uid_sample_mentor_nomsa',
      requesterName: 'Nomsa Dlamini (Sample)',
      requesterEmail: 'nomsa.dlamini.sample@example.invalid',
      requesterRole: 'Mentor',
      type: 'correction',
      details:
        'Please update my employer job title on my 2026/27 application archive to Principal Mining Engineer.',
      createdAt: created9DaysAgo,
      dueDate: computeDueDateIso(created9DaysAgo, 30),
      status: 'In progress',
      handlerUid: 'uid_chair_default',
      handlerName: 'WIM Chairperson',
      notes: 'Verified updated title; updating archived mentor application metadata.',
      statusHistory: [
        {
          id: 'dsrh_2a',
          toStatus: 'Open',
          changedByUid: 'uid_sample_mentor_nomsa',
          changedByName: 'Nomsa Dlamini (Sample)',
          changedAt: created9DaysAgo,
          note: 'Correction request submitted via My data.',
        },
        {
          id: 'dsrh_2b',
          fromStatus: 'Open',
          toStatus: 'In progress',
          changedByUid: 'uid_chair_default',
          changedByName: 'WIM Chairperson',
          changedAt: `${shiftIsoDate(today, -6)}T10:00:00.000Z`,
          note: 'Verified updated title; updating archived mentor application metadata.',
        },
      ],
      updatedAt: `${shiftIsoDate(today, -6)}T10:00:00.000Z`,
    },
    {
      id: 'dsr_sample_completed',
      requesterUid: 'uid_sample_req_3',
      requesterName: 'Bongani Sithole (Sample)',
      requesterEmail: 'bongani.sithole.sample@example.invalid',
      requesterRole: 'Committee',
      type: 'deletion',
      details: 'Remove my personal mobile number from committee outreach backups.',
      createdAt: created25DaysAgo,
      dueDate: computeDueDateIso(created25DaysAgo, 30),
      status: 'Completed',
      handlerUid: 'uid_chair_default',
      handlerName: 'WIM Chairperson',
      notes: 'Personal mobile number removed and backup CSV purged.',
      statusHistory: [
        {
          id: 'dsrh_3a',
          toStatus: 'Open',
          changedByUid: 'uid_sample_req_3',
          changedByName: 'Bongani Sithole (Sample)',
          changedAt: created25DaysAgo,
          note: 'Request submitted.',
        },
        {
          id: 'dsrh_3b',
          fromStatus: 'Open',
          toStatus: 'Completed',
          changedByUid: 'uid_chair_default',
          changedByName: 'WIM Chairperson',
          changedAt: updated20DaysAgo,
          note: 'Personal mobile number removed and backup CSV purged.',
        },
      ],
      updatedAt: updated20DaysAgo,
    },
  ];
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

class LocalStoragePrivacyRepository {
  private noticeListeners = new Set<(config: PrivacyNoticeConfig) => void>();
  private consentListeners = new Set<(records: UserConsentRecord[]) => void>();
  private requestListeners = new Set<() => void>();
  private retentionListeners = new Set<(settings: RetentionSettings) => void>();
  private auditListeners = new Set<() => void>();

  /* =========================================================
     PRIVACY NOTICE CONFIG
     ========================================================= */

  getPrivacyNotice(): PrivacyNoticeConfig {
    const raw = loadJson<PrivacyNoticeConfig | null>(STORAGE_KEYS.NOTICE, null);
    if (!raw || !raw.text) {
      saveJson(STORAGE_KEYS.NOTICE, DEFAULT_PRIVACY_NOTICE);
      return { ...DEFAULT_PRIVACY_NOTICE };
    }
    return {
      ...DEFAULT_PRIVACY_NOTICE,
      ...raw,
    };
  }

  subscribePrivacyNotice(onChange: (config: PrivacyNoticeConfig) => void): () => void {
    this.noticeListeners.add(onChange);
    onChange(this.getPrivacyNotice());
    return () => {
      this.noticeListeners.delete(onChange);
    };
  }

  async updatePrivacyNotice(
    actor: AuthUser,
    updates: {
      version: string;
      text: string;
      contactName: string;
      contactEmail: string;
      contactDetails: string;
    }
  ): Promise<PrivacyNoticeConfig> {
    if (actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can edit the Privacy Notice.');
    }
    if (!updates.version.trim()) {
      throw new Error('Privacy Notice version number is required (e.g. v1.1).');
    }
    if (!updates.text.trim()) {
      throw new Error('Privacy Notice text cannot be empty.');
    }
    if (!updates.contactEmail.trim()) {
      throw new Error('Privacy contact email is required.');
    }

    const next: PrivacyNoticeConfig = {
      version: updates.version.trim(),
      text: updates.text.trim(),
      contactName: updates.contactName.trim() || DEFAULT_PRIVACY_NOTICE.contactName,
      contactEmail: updates.contactEmail.trim(),
      contactDetails: updates.contactDetails.trim(),
      lastUpdated: getTodayIsoDate(),
      updatedBy: actor.displayName,
    };
    saveJson(STORAGE_KEYS.NOTICE, next);
    this.noticeListeners.forEach((cb) => cb({ ...next }));
    return next;
  }

  /* =========================================================
     PER-USER CONSENTS (FIRST SIGN-IN & VERSION UPDATES)
     ========================================================= */

  private readConsents(): UserConsentRecord[] {
    const raw = loadJson<UserConsentRecord[] | null>(STORAGE_KEYS.CONSENTS, null);
    return Array.isArray(raw) ? raw : [];
  }

  private writeConsents(records: UserConsentRecord[]): void {
    saveJson(STORAGE_KEYS.CONSENTS, records);
    this.consentListeners.forEach((cb) => cb([...records]));
  }

  getConsentForUser(uid: string): UserConsentRecord | null {
    return this.readConsents().find((c) => c.uid === uid) ?? null;
  }

  getConsentByEmail(email?: string): UserConsentRecord | null {
    const normalized = email?.trim().toLowerCase() || '';
    if (!normalized) return null;
    return (
      this.readConsents().find(
        (c) => c.email && c.email.trim().toLowerCase() === normalized
      ) ?? null
    );
  }

  hasAcceptedCurrentNotice(uid: string): boolean {
    const notice = this.getPrivacyNotice();
    const record = this.getConsentForUser(uid);
    if (!record) return false;
    return record.noticeVersion.trim() === notice.version.trim();
  }

  subscribeConsents(onChange: (records: UserConsentRecord[]) => void): () => void {
    this.consentListeners.add(onChange);
    onChange(this.readConsents());
    return () => {
      this.consentListeners.delete(onChange);
    };
  }

  async saveUserConsent(
    actor: AuthUser,
    options: {
      programmeEmailsConsent: boolean;
      anonymisedReportsConsent: boolean;
    }
  ): Promise<UserConsentRecord> {
    const notice = this.getPrivacyNotice();
    const now = new Date().toISOString();
    const existing = this.readConsents();
    const record: UserConsentRecord = {
      uid: actor.uid,
      email: actor.email,
      displayName: actor.displayName,
      role: actor.role,
      noticeVersion: notice.version,
      acceptedAt: now,
      programmeEmailsConsent: Boolean(options.programmeEmailsConsent),
      anonymisedReportsConsent: Boolean(options.anonymisedReportsConsent),
      updatedAt: now,
    };
    const next = [record, ...existing.filter((c) => c.uid !== actor.uid)];
    this.writeConsents(next);
    return record;
  }

  async updateOptionalConsents(
    actor: AuthUser,
    options: {
      programmeEmailsConsent: boolean;
      anonymisedReportsConsent: boolean;
    }
  ): Promise<UserConsentRecord> {
    const notice = this.getPrivacyNotice();
    const existing = this.readConsents();
    const current = existing.find((c) => c.uid === actor.uid);
    const now = new Date().toISOString();

    const updated: UserConsentRecord = current
      ? {
          ...current,
          programmeEmailsConsent: Boolean(options.programmeEmailsConsent),
          anonymisedReportsConsent: Boolean(options.anonymisedReportsConsent),
          updatedAt: now,
        }
      : {
          uid: actor.uid,
          email: actor.email,
          displayName: actor.displayName,
          role: actor.role,
          noticeVersion: notice.version,
          acceptedAt: now,
          programmeEmailsConsent: Boolean(options.programmeEmailsConsent),
          anonymisedReportsConsent: Boolean(options.anonymisedReportsConsent),
          updatedAt: now,
        };

    const next = [updated, ...existing.filter((c) => c.uid !== actor.uid)];
    this.writeConsents(next);
    return updated;
  }

  /* =========================================================
     DATA SUBJECT REQUESTS
     ========================================================= */

  private readRequests(): DataSubjectRequest[] {
    const raw = loadJson<DataSubjectRequest[] | null>(STORAGE_KEYS.REQUESTS, null);
    if (!raw) {
      const seed = buildSeedRequests();
      saveJson(STORAGE_KEYS.REQUESTS, seed);
      return seed;
    }
    return Array.isArray(raw) ? raw : [];
  }

  private writeRequests(requests: DataSubjectRequest[]): void {
    saveJson(STORAGE_KEYS.REQUESTS, requests);
    this.requestListeners.forEach((cb) => cb());
  }

  subscribeAllRequests(
    actor: AuthUser,
    onChange: (requests: DataSubjectRequest[]) => void
  ): () => void {
    if (!actor || actor.role !== 'Chairperson') {
      onChange([]);
      return () => {};
    }
    const emit = () => {
      const list = [...this.readRequests()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      onChange(list);
    };
    this.requestListeners.add(emit);
    emit();
    return () => {
      this.requestListeners.delete(emit);
    };
  }

  subscribeOwnRequests(
    actor: AuthUser,
    onChange: (requests: DataSubjectRequest[]) => void
  ): () => void {
    const normalizedEmail = actor.email.trim().toLowerCase();
    const emit = () => {
      const own = this.readRequests()
        .filter(
          (r) =>
            r.requesterUid === actor.uid ||
            (normalizedEmail && r.requesterEmail.trim().toLowerCase() === normalizedEmail)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(own);
    };
    this.requestListeners.add(emit);
    emit();
    return () => {
      this.requestListeners.delete(emit);
    };
  }

  async createRequest(
    actor: AuthUser,
    input: {
      type: DataSubjectRequestType;
      details: string;
    }
  ): Promise<DataSubjectRequest> {
    const cleanDetails = input.details.trim();
    if (!cleanDetails) {
      throw new Error('Please describe what you would like us to correct or delete.');
    }
    const now = new Date().toISOString();
    const request: DataSubjectRequest = {
      id: generateId('dsr'),
      requesterUid: actor.uid,
      requesterName: actor.displayName,
      requesterEmail: actor.email,
      requesterRole: actor.role,
      type: input.type,
      details: cleanDetails,
      createdAt: now,
      dueDate: computeDueDateIso(now, 30),
      status: 'Open',
      notes: '',
      statusHistory: [
        {
          id: generateId('dsrh'),
          toStatus: 'Open',
          changedByUid: actor.uid,
          changedByName: actor.displayName,
          changedAt: now,
          note: `Submitted ${input.type} request.`,
        },
      ],
      updatedAt: now,
    };

    const existing = this.readRequests();
    this.writeRequests([request, ...existing]);
    return request;
  }

  async updateRequestStatus(
    actor: AuthUser,
    requestId: string,
    updates: {
      status: DataSubjectRequestStatus;
      note: string;
    }
  ): Promise<DataSubjectRequest> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can manage privacy requests.');
    }
    const cleanNote = updates.note.trim();
    if (!cleanNote) {
      throw new Error('A handling note is required when updating a privacy request.');
    }

    const list = this.readRequests();
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx === -1) {
      throw new Error('Privacy request not found.');
    }

    const current = list[idx];
    const now = new Date().toISOString();
    const historyEntry: DataSubjectRequestHistoryEntry = {
      id: generateId('dsrh'),
      fromStatus: current.status,
      toStatus: updates.status,
      changedByUid: actor.uid,
      changedByName: actor.displayName,
      changedAt: now,
      note: cleanNote,
    };

    const updated: DataSubjectRequest = {
      ...current,
      status: updates.status,
      handlerUid: actor.uid,
      handlerName: actor.displayName,
      notes: cleanNote,
      statusHistory: [...current.statusHistory, historyEntry],
      updatedAt: now,
    };

    const next = [...list];
    next[idx] = updated;
    this.writeRequests(next);
    return updated;
  }

  /* =========================================================
     PERSONAL DATA EXPORT (STRICTLY SCOPED TO ACTOR)
     ========================================================= */

  async collectUserDataExport(actor: AuthUser): Promise<{
    jsonPayload: Record<string, unknown>;
    csvContent: string;
    filenameBase: string;
  }> {
    const now = new Date().toISOString();
    const consent = this.getConsentForUser(actor.uid);
    const normalizedEmail = actor.email.trim().toLowerCase();

    const ownRequests = this.readRequests().filter(
      (r) =>
        r.requesterUid === actor.uid ||
        (normalizedEmail && r.requesterEmail.trim().toLowerCase() === normalizedEmail)
    );

    const snapshot = mentorshipRepository.getAllSnapshot();

    if (isParticipantRole(actor.role)) {
      const scoped = mentorshipRepository.getScopedPortalData(actor);
      const ownApplications = snapshot.applications.filter(
        (a) =>
          (scoped.person && a.personId === scoped.person.id) ||
          (normalizedEmail && a.email.trim().toLowerCase() === normalizedEmail)
      );

      const jsonPayload = {
        exportedAt: now,
        exportedFor: {
          uid: actor.uid,
          displayName: actor.displayName,
          email: actor.email,
          role: actor.role,
        },
        consentRecord: consent,
        mentorshipProfile: scoped.person,
        ownApplications,
        ownPairing: scoped.pairing,
        pairingPartners: scoped.partners,
        ownCheckIns: scoped.checkIns,
        ownReMatchRequests: scoped.ownReMatchRequests,
        ownSurveys: scoped.ownSurveys,
        dataSubjectRequests: ownRequests,
      };

      const rows: string[][] = [['Category', 'Field / Date', 'Value']];
      rows.push(['Account', 'Display Name', actor.displayName]);
      rows.push(['Account', 'Email', actor.email]);
      rows.push(['Account', 'Role', actor.role]);
      if (consent) {
        rows.push(['Consent', 'Notice Version', consent.noticeVersion]);
        rows.push(['Consent', 'Accepted At', consent.acceptedAt]);
        rows.push([
          'Consent',
          'Programme Emails',
          consent.programmeEmailsConsent ? 'Yes' : 'No',
        ]);
        rows.push([
          'Consent',
          'Anonymised Reports',
          consent.anonymisedReportsConsent ? 'Yes' : 'No',
        ]);
      }
      if (scoped.person) {
        rows.push(['Mentorship Profile', 'Full Name', scoped.person.fullName]);
        rows.push(['Mentorship Profile', 'Phone', scoped.person.phone ?? '']);
        rows.push(['Mentorship Profile', 'Field / Discipline', scoped.person.fieldDiscipline]);
        rows.push(['Mentorship Profile', 'Year / Stage', scoped.person.yearOfStudy]);
        rows.push(['Mentorship Profile', 'Availability', scoped.person.availability]);
        rows.push(['Mentorship Profile', 'Goals', scoped.person.goals]);
      }
      if (scoped.pairing) {
        rows.push([
          'Pairing',
          `Cycle ${scoped.pairing.cycle} (${scoped.pairing.status})`,
          scoped.partners.map((p) => `${p.fullName} (${p.email})`).join('; '),
        ]);
      }
      scoped.checkIns.forEach((ci) => {
        rows.push([
          'Check-in',
          `${ci.date} (${ci.channel}${ci.rating ? `, rating ${ci.rating}/5` : ''})`,
          `${ci.loggedBy}: ${ci.note}`,
        ]);
      });
      ownRequests.forEach((req) => {
        rows.push([
          'Privacy Request',
          `${req.createdAt.slice(0, 10)} · ${req.type} (${req.status})`,
          req.details,
        ]);
      });

      const csvContent = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
      const safeName = actor.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return {
        jsonPayload,
        csvContent,
        filenameBase: `wim-my-data-${safeName}-${getTodayIsoDate()}`,
      };
    }

    // Committee / Mentorship Lead / Chairperson self-scoped data export
    const allSponsors = await sponsorRepository.getAll();
    const authoredSponsorLogs = allSponsors
      .flatMap((s) =>
        s.contactLogs
          .filter(
            (log) =>
              log.loggedByUid === actor.uid ||
              log.loggedByName?.trim().toLowerCase() === actor.displayName.trim().toLowerCase()
          )
          .map((log) => ({
            companyName: s.companyName,
            date: log.date,
            channel: log.channel ?? 'Email',
            note: log.note,
          }))
      );

    const reviewedApplications = snapshot.applications
      .filter((a) => a.lastReviewedByUid === actor.uid)
      .map((a) => ({
        applicationId: a.id,
        cycle: a.cycle,
        role: a.role,
        status: a.status,
        lastReviewedAt: a.lastReviewedAt,
      }));

    const jsonPayload = {
      exportedAt: now,
      exportedFor: {
        uid: actor.uid,
        displayName: actor.displayName,
        email: actor.email,
        role: actor.role,
        createdAt: actor.createdAt,
      },
      consentRecord: consent,
      dataSubjectRequests: ownRequests,
      authoredContactLogs: authoredSponsorLogs,
      reviewedApplicationIds: reviewedApplications,
    };

    const rows: string[][] = [['Category', 'Field / Date', 'Value']];
    rows.push(['Account', 'Display Name', actor.displayName]);
    rows.push(['Account', 'Email', actor.email]);
    rows.push(['Account', 'Role', actor.role]);
    if (consent) {
      rows.push(['Consent', 'Notice Version', consent.noticeVersion]);
      rows.push(['Consent', 'Accepted At', consent.acceptedAt]);
      rows.push([
        'Consent',
        'Programme Emails',
        consent.programmeEmailsConsent ? 'Yes' : 'No',
      ]);
      rows.push([
        'Consent',
        'Anonymised Reports',
        consent.anonymisedReportsConsent ? 'Yes' : 'No',
      ]);
    }
    ownRequests.forEach((req) => {
      rows.push([
        'Privacy Request',
        `${req.createdAt.slice(0, 10)} · ${req.type} (${req.status})`,
        req.details,
      ]);
    });
    authoredSponsorLogs.forEach((log) => {
      rows.push(['Sponsor Log Authored', `${log.date} · ${log.companyName}`, log.note]);
    });

    const csvContent = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    const safeName = actor.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      jsonPayload,
      csvContent,
      filenameBase: `wim-my-data-${safeName}-${getTodayIsoDate()}`,
    };
  }

  /* =========================================================
     CHAIRPERSON-ONLY PERSONAL DATA ERASURE (PRESERVING COUNTS)
     ========================================================= */

  async deletePersonPersonalData(
    actor: AuthUser,
    personId: string,
    confirmationName: string
  ): Promise<void> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error("Access denied: only the Chairperson can delete a person's personal data.");
    }
    const { people } = mentorshipRepository.getAllSnapshot();
    const target = people.find((p) => p.id === personId);
    if (!target) {
      throw new Error('Person record not found.');
    }
    if (target.anonymised) {
      throw new Error('This person’s personal details have already been anonymised.');
    }
    if (confirmationName.trim() !== target.fullName.trim()) {
      throw new Error(
        `Confirmation name did not match "${target.fullName}". No data was deleted.`
      );
    }

    const originalEmail = target.email;
    await mentorshipRepository.anonymisePersonData(personId);
    await authService.scrubParticipantPii(personId, originalEmail);
  }

  /* =========================================================
     RETENTION SETTINGS & REVIEW (CHAIRPERSON ONLY)
     ========================================================= */

  getRetentionSettings(): RetentionSettings {
    const raw = loadJson<Partial<RetentionSettings> | null>(STORAGE_KEYS.RETENTION, null);
    if (!raw) {
      saveJson(STORAGE_KEYS.RETENTION, DEFAULT_RETENTION_SETTINGS);
      return { ...DEFAULT_RETENTION_SETTINGS };
    }
    return {
      unsuccessfulApplicationsMonths:
        typeof raw.unsuccessfulApplicationsMonths === 'number' &&
        raw.unsuccessfulApplicationsMonths >= 1
          ? raw.unsuccessfulApplicationsMonths
          : DEFAULT_RETENTION_SETTINGS.unsuccessfulApplicationsMonths,
      endedPairingsMonths:
        typeof raw.endedPairingsMonths === 'number' && raw.endedPairingsMonths >= 1
          ? raw.endedPairingsMonths
          : DEFAULT_RETENTION_SETTINGS.endedPairingsMonths,
      inactiveSponsorsMonths:
        typeof raw.inactiveSponsorsMonths === 'number' && raw.inactiveSponsorsMonths >= 1
          ? raw.inactiveSponsorsMonths
          : DEFAULT_RETENTION_SETTINGS.inactiveSponsorsMonths,
    };
  }

  subscribeRetentionSettings(onChange: (settings: RetentionSettings) => void): () => void {
    this.retentionListeners.add(onChange);
    onChange(this.getRetentionSettings());
    return () => {
      this.retentionListeners.delete(onChange);
    };
  }

  async updateRetentionSettings(
    actor: AuthUser,
    updates: Partial<RetentionSettings>
  ): Promise<RetentionSettings> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can update retention periods.');
    }
    const current = this.getRetentionSettings();
    const next: RetentionSettings = {
      unsuccessfulApplicationsMonths: Math.max(
        1,
        Math.round(
          updates.unsuccessfulApplicationsMonths ?? current.unsuccessfulApplicationsMonths
        )
      ),
      endedPairingsMonths: Math.max(
        1,
        Math.round(updates.endedPairingsMonths ?? current.endedPairingsMonths)
      ),
      inactiveSponsorsMonths: Math.max(
        1,
        Math.round(updates.inactiveSponsorsMonths ?? current.inactiveSponsorsMonths)
      ),
    };
    saveJson(STORAGE_KEYS.RETENTION, next);
    this.retentionListeners.forEach((cb) => cb({ ...next }));
    return next;
  }

  computeRetentionCandidates(actor: AuthUser, sponsors: Sponsor[]): RetentionCandidate[] {
    if (!actor || actor.role !== 'Chairperson') return [];

    const retention = this.getRetentionSettings();
    const snapshot = mentorshipRepository.getAllSnapshot();
    const archivedSet = new Set(snapshot.settings.archivedCycles);
    const peopleById = new Map(snapshot.people.map((p) => [p.id, p]));
    const candidates: RetentionCandidate[] = [];
    const seenEntityIds = new Set<string>();
    const now = new Date();

    // 1. Unsuccessful applications past retention cutoff (Rejected / Waitlisted)
    for (const app of snapshot.applications) {
      if (app.anonymised) continue;
      if (app.status !== 'Rejected' && app.status !== 'Waitlisted') continue;
      const refDate = app.lastReviewedAt || app.updatedAt || app.submittedAt;
      const elapsedMonths = monthsBetween(refDate, now);
      if (elapsedMonths >= retention.unsuccessfulApplicationsMonths) {
        seenEntityIds.add(app.id);
        candidates.push({
          id: `unsuccessful_application:${app.id}`,
          kind: 'unsuccessful_application',
          entityId: app.id,
          entityType: 'application',
          title: app.fullName,
          subtitle: `${app.role === 'mentor' ? 'Mentor' : 'Mentee'} application · ${app.status} (${app.cycle})`,
          cycle: app.cycle,
          referenceDate: refDate.slice(0, 10),
          reason: `Unsuccessful application older than ${retention.unsuccessfulApplicationsMonths} months (~${Math.floor(elapsedMonths)} mos ago).`,
          alreadyAnonymised: false,
        });
      }
    }

    // 2. Ended pairings & check-ins past retention cutoff
    for (const pairing of snapshot.pairings) {
      const pairingAnonymised = Boolean(
        pairing.notes?.includes('redacted under POPIA retention policy')
      );
      if (pairingAnonymised) continue;
      if (pairing.status === 'ended') {
        const refDate = pairing.endDate || pairing.updatedAt || pairing.startDate;
        const elapsedMonths = monthsBetween(refDate, now);
        if (elapsedMonths >= retention.endedPairingsMonths) {
          const mentor = peopleById.get(pairing.mentorId);
          const mentees = pairing.menteeIds
            .map((id) => peopleById.get(id)?.fullName || 'Mentee')
            .join(', ');
          seenEntityIds.add(pairing.id);
          candidates.push({
            id: `ended_pairing:${pairing.id}`,
            kind: 'ended_pairing',
            entityId: pairing.id,
            entityType: 'pairing',
            title: `${mentor?.fullName ?? 'Mentor'} ↔ ${mentees}`,
            subtitle: `Ended pairing · Cycle ${pairing.cycle}`,
            cycle: pairing.cycle,
            referenceDate: refDate.slice(0, 10),
            reason: `Ended pairing older than ${retention.endedPairingsMonths} months (~${Math.floor(elapsedMonths)} mos ago).`,
            alreadyAnonymised: false,
          });
        }
      }
    }

    // 3. Inactive sponsor contacts past retention cutoff
    for (const sponsor of sponsors) {
      if (sponsor.anonymised) continue;
      if (sponsor.status !== 'Declined' && sponsor.status !== 'Not contacted') continue;
      const refDate = sponsor.dateLastContacted || sponsor.updatedAt || sponsor.createdAt;
      const elapsedMonths = monthsBetween(refDate, now);
      if (elapsedMonths >= retention.inactiveSponsorsMonths) {
        candidates.push({
          id: `inactive_sponsor:${sponsor.id}`,
          kind: 'inactive_sponsor',
          entityId: sponsor.id,
          entityType: 'sponsor',
          title: `${sponsor.companyName} — ${sponsor.contactPerson}`,
          subtitle: `Sponsor contact · ${sponsor.status}`,
          referenceDate: refDate.slice(0, 10),
          reason: `Inactive sponsor contact older than ${retention.inactiveSponsorsMonths} months (~${Math.floor(elapsedMonths)} mos ago).`,
          alreadyAnonymised: false,
        });
      }
    }

    // 4. Records inside archived mentorship cycles
    for (const pairing of snapshot.pairings) {
      if (!archivedSet.has(pairing.cycle) || seenEntityIds.has(pairing.id)) continue;
      const pairingAnonymised = Boolean(
        pairing.notes?.includes('redacted under POPIA retention policy')
      );
      if (pairingAnonymised) continue;
      const mentor = peopleById.get(pairing.mentorId);
      const mentees = pairing.menteeIds
        .map((id) => peopleById.get(id)?.fullName || 'Mentee')
        .join(', ');
      seenEntityIds.add(pairing.id);
      candidates.push({
        id: `archived_cycle_record:${pairing.id}`,
        kind: 'archived_cycle_record',
        entityId: pairing.id,
        entityType: 'pairing',
        title: `${mentor?.fullName ?? 'Mentor'} ↔ ${mentees}`,
        subtitle: `Archived cycle ${pairing.cycle} · Pairing & check-ins`,
        cycle: pairing.cycle,
        referenceDate: (pairing.endDate || pairing.startDate).slice(0, 10),
        reason: `Cycle ${pairing.cycle} is archived and queued for retention review.`,
        alreadyAnonymised: false,
      });
    }

    for (const app of snapshot.applications) {
      if (!archivedSet.has(app.cycle) || seenEntityIds.has(app.id) || app.anonymised) {
        continue;
      }
      seenEntityIds.add(app.id);
      candidates.push({
        id: `archived_cycle_record:${app.id}`,
        kind: 'archived_cycle_record',
        entityId: app.id,
        entityType: 'application',
        title: app.fullName,
        subtitle: `Archived cycle ${app.cycle} · ${app.role} application (${app.status})`,
        cycle: app.cycle,
        referenceDate: app.submittedAt.slice(0, 10),
        reason: `Cycle ${app.cycle} is archived and queued for retention review.`,
        alreadyAnonymised: false,
      });
    }

    return candidates.sort((a, b) => a.referenceDate.localeCompare(b.referenceDate));
  }

  async executeRetentionBulkAction(
    actor: AuthUser,
    candidates: RetentionCandidate[],
    action: 'anonymise' | 'delete'
  ): Promise<number> {
    if (!actor || actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can run retention actions.');
    }
    if (candidates.length === 0) return 0;

    let processed = 0;
    const sponsorIdsToDelete: string[] = [];

    for (const item of candidates) {
      if (item.entityType === 'application') {
        if (action === 'anonymise') {
          await mentorshipRepository.anonymiseApplicationData(item.entityId);
        } else {
          await mentorshipRepository.deleteApplicationRecord(item.entityId);
        }
        processed += 1;
      } else if (item.entityType === 'pairing') {
        if (action === 'anonymise') {
          await mentorshipRepository.anonymisePairingAndCheckIns(item.entityId);
        } else {
          await mentorshipRepository.deletePairingAndCheckIns(item.entityId);
        }
        processed += 1;
      } else if (item.entityType === 'sponsor') {
        if (action === 'anonymise') {
          await sponsorRepository.anonymiseSponsor(item.entityId);
        } else {
          sponsorIdsToDelete.push(item.entityId);
        }
        processed += 1;
      } else if (item.entityType === 'person') {
        await mentorshipRepository.anonymisePersonData(item.entityId);
        processed += 1;
      }
    }

    if (sponsorIdsToDelete.length > 0) {
      await sponsorRepository.deleteSponsorsBulk(sponsorIdsToDelete);
    }

    return processed;
  }

  /* =========================================================
     PII REVEAL AUDIT LOG
     ========================================================= */

  private readAuditLogs(): PiiRevealAuditEntry[] {
    const raw = loadJson<PiiRevealAuditEntry[] | null>(STORAGE_KEYS.AUDIT_LOGS, null);
    return Array.isArray(raw) ? raw : [];
  }

  private writeAuditLogs(logs: PiiRevealAuditEntry[]): void {
    saveJson(STORAGE_KEYS.AUDIT_LOGS, logs);
    this.auditListeners.forEach((cb) => cb());
  }

  async logPiiReveal(
    actor: AuthUser,
    input: {
      targetType: PiiRevealTargetType;
      targetId: string;
      targetLabel: string;
      fieldsRevealed: string[];
    }
  ): Promise<void> {
    const entry: PiiRevealAuditEntry = {
      id: generateId('pii'),
      eventType: 'pii_reveal',
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      targetType: input.targetType,
      targetId: input.targetId,
      targetLabel: input.targetLabel,
      fieldsRevealed: input.fieldsRevealed,
      revealedAt: new Date().toISOString(),
    };
    const existing = this.readAuditLogs();
    // Keep latest 250 entries cleanly bounded
    this.writeAuditLogs([entry, ...existing].slice(0, 250));
  }

  async logDocumentAudit(
    actor: AuthUser,
    input: {
      eventType: 'document_upload' | 'document_download' | 'document_delete';
      documentId: string;
      documentTitle: string;
      sponsorName: string;
      docType: string;
      details?: string;
    }
  ): Promise<void> {
    const entry: PiiRevealAuditEntry = {
      id: generateId('docaud'),
      eventType: input.eventType,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      targetType: 'sponsor_document',
      targetId: input.documentId,
      targetLabel: `${input.sponsorName} — ${input.documentTitle}`,
      fieldsRevealed: [input.docType],
      details: input.details,
      revealedAt: new Date().toISOString(),
    };
    const existing = this.readAuditLogs();
    this.writeAuditLogs([entry, ...existing].slice(0, 250));
  }

  async logFeedbackAudit(input: {
    feedbackId: string;
    feedbackType: string;
    pagePath?: string;
    userRole?: string;
  }): Promise<void> {
    // Zero PII stored in feedback audit log
    const entry: PiiRevealAuditEntry = {
      id: generateId('fba'),
      eventType: 'feedback_submission',
      actorUid: 'anonymous_feedback',
      actorName: 'Anonymous Feedback Submitter',
      actorRole: (input.userRole as AuthUser['role']) || 'Mentee',
      targetType: 'feedback_submission',
      targetId: input.feedbackId,
      targetLabel: `${input.feedbackType} feedback${input.pagePath ? ` (${input.pagePath})` : ''}`,
      fieldsRevealed: ['type', ...(input.pagePath ? ['pagePath'] : [])],
      details: 'Zero-PII feedback submitted.',
      revealedAt: new Date().toISOString(),
    };
    const existing = this.readAuditLogs();
    this.writeAuditLogs([entry, ...existing].slice(0, 250));
  }

  subscribePiiAuditLogs(
    actor: AuthUser,
    onChange: (entries: PiiRevealAuditEntry[]) => void
  ): () => void {
    if (!actor || actor.role !== 'Chairperson') {
      onChange([]);
      return () => {};
    }
    const emit = () => {
      onChange(this.readAuditLogs());
    };
    this.auditListeners.add(emit);
    emit();
    return () => {
      this.auditListeners.delete(emit);
    };
  }
}

export const privacyRepository = new LocalStoragePrivacyRepository();
