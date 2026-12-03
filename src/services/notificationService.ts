import { AuthUser, isParticipantRole } from '../types/auth';
import {
  MentorshipApplication,
  MentorshipCheckIn,
  MentorshipPairing,
  MentorshipPerson,
  MentorshipSettings,
  ReMatchRequest,
} from '../types/mentorship';
import {
  ALL_NOTIFICATION_TYPES,
  AppNotification,
  COMMITTEE_NOTIFICATION_TYPES,
  EmailDispatchPreview,
  EmailTemplateConfig,
  NotificationType,
  PARTICIPANT_NOTIFICATION_TYPES,
  UserNotificationPreferences,
} from '../types/notification';
import { DataSubjectRequest } from '../types/privacy';
import { Sponsor } from '../types/sponsor';
import { formatDisplayDate, generateId, getDaysFromToday, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';
import { getPairingOverdueStatus } from '../utils/mentorship';
import { getPermissionsForUser } from '../utils/permissions';
import { getDaysRemainingForRequest, isRequestOverdue } from '../utils/privacy';
import { getDueRenewalsCount } from '../utils/renewals';
import { documentRepository } from './documentRepository';
import { privacyRepository } from './privacyRepository';
import { reportRepository } from './reportRepository';

const STORAGE_KEYS = {
  PREFS: 'wim_notification_prefs_v1',
  TEMPLATES: 'wim_notification_email_templates_v1',
  READ_IDS: 'wim_notification_read_ids_v1',
  STORED_ITEMS: 'wim_notification_stored_items_v1',
};

export const NOTIFICATION_TYPE_META: Record<
  NotificationType,
  { label: string; description: string; audience: 'Committee' | 'Mentor / Mentee' }
> = {
  overdue_followups: {
    label: 'Overdue sponsor follow-ups',
    description: 'Sponsors whose follow-up date is today or overdue (Chairperson only).',
    audience: 'Committee',
  },
  renewals_due: {
    label: 'Sponsor renewals due',
    description: 'Confirmed or historical sponsors approaching renewal or overdue.',
    audience: 'Committee',
  },
  applications_waiting: {
    label: 'Mentorship applications waiting',
    description: 'Applications in Applied, Under review, or Interview needed status.',
    audience: 'Committee',
  },
  flagged_checkins: {
    label: 'Flagged "I need help" check-ins',
    description: 'Mentorship check-ins where a mentor or mentee requested committee help.',
    audience: 'Committee',
  },
  rematch_requests: {
    label: 'Mentorship re-match requests',
    description: 'Open or paused re-match requests (Chairperson & Mentorship Lead only).',
    audience: 'Committee',
  },
  new_feedback: {
    label: 'New user feedback submissions',
    description: 'Bug reports, suggestions, and questions sent to the Chairperson inbox.',
    audience: 'Committee',
  },
  privacy_requests_due: {
    label: 'Privacy requests nearing due date',
    description: 'POPIA correction or deletion requests overdue or due within 7 days.',
    audience: 'Committee',
  },
  missing_documents: {
    label: 'Missing sponsor documents',
    description: 'Confirmed sponsors without an uploaded MOU or Invoice.',
    audience: 'Committee',
  },
  reports_outstanding: {
    label: 'Sponsor reports outstanding',
    description: 'Confirmed sponsors whose impact report is Not started or Draft.',
    audience: 'Committee',
  },
  checkin_due_soon: {
    label: 'Check-in due soon',
    description: 'Your mentorship check-in window is within 7 days of the cycle interval.',
    audience: 'Mentor / Mentee',
  },
  checkin_overdue: {
    label: 'Check-in overdue',
    description: 'Your pairing has passed the configured check-in interval.',
    audience: 'Mentor / Mentee',
  },
  mentorship_lead_message: {
    label: 'Messages from Mentorship Lead',
    description: 'Direct check-in reminders and updates from the WIM Mentorship Lead.',
    audience: 'Mentor / Mentee',
  },
};

export function getAllowedNotificationTypesForUser(user: AuthUser): NotificationType[] {
  if (isParticipantRole(user.role)) {
    return [...PARTICIPANT_NOTIFICATION_TYPES];
  }
  if (user.role === 'Chairperson') {
    return [...COMMITTEE_NOTIFICATION_TYPES];
  }
  if (user.role === 'Mentorship Lead') {
    return ['applications_waiting', 'flagged_checkins', 'rematch_requests'];
  }
  if (user.role === 'Treasurer') {
    return ['renewals_due', 'missing_documents'];
  }
  if (user.role === 'Sponsorship Officer') {
    return ['renewals_due', 'missing_documents', 'reports_outstanding'];
  }
  // Committee (View-only)
  return [
    'renewals_due',
    'applications_waiting',
    'flagged_checkins',
    'missing_documents',
    'reports_outstanding',
  ];
}

function buildDefaultTemplates(): EmailTemplateConfig[] {
  const updatedAt = '2026-03-01T09:00:00.000Z';
  const updatedBy = 'WIM Chairperson (Sample)';

  return [
    {
      type: 'overdue_followups',
      label: NOTIFICATION_TYPE_META.overdue_followups.label,
      audience: 'Committee',
      subject: '[WIM] Overdue sponsor follow-up reminder: {{title}}',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease open the Follow-ups queue in WIM Tracker to log today\u2019s outreach or reschedule the reminder.\n\nRegards,\nWIM Chairperson',
      updatedAt,
      updatedBy,
    },
    {
      type: 'renewals_due',
      label: NOTIFICATION_TYPE_META.renewals_due.label,
      audience: 'Committee',
      subject: '[WIM] Sponsor renewal window alert',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nReview the Renewals page to prepare thank-you summaries and renewal outreach.\n\nRegards,\nWIM Sponsorship Committee',
      updatedAt,
      updatedBy,
    },
    {
      type: 'applications_waiting',
      label: NOTIFICATION_TYPE_META.applications_waiting.label,
      audience: 'Committee',
      subject: '[WIM Mentorship] Applications awaiting review',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease open Mentorship \u2192 Applications to complete reviewer checklists.\n\nRegards,\nWIM Mentorship Lead',
      updatedAt,
      updatedBy,
    },
    {
      type: 'flagged_checkins',
      label: NOTIFICATION_TYPE_META.flagged_checkins.label,
      audience: 'Committee',
      subject: '[WIM Mentorship] Flagged check-in requiring committee support',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease check Mentorship \u2192 Check-ins (Flagged filter) promptly.\n\nRegards,\nWIM Mentorship Lead',
      updatedAt,
      updatedBy,
    },
    {
      type: 'rematch_requests',
      label: NOTIFICATION_TYPE_META.rematch_requests.label,
      audience: 'Committee',
      subject: '[WIM Mentorship] Pairing re-match request awaiting sensitive review',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease open Mentorship \u2192 Pairings to review the private Re-match queue carefully.\n\nRegards,\nWIM Mentorship Committee',
      updatedAt,
      updatedBy,
    },
    {
      type: 'new_feedback',
      label: NOTIFICATION_TYPE_META.new_feedback.label,
      audience: 'Committee',
      subject: '[WIM] New feedback item in Chairperson inbox',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nOpen the Feedback inbox in WIM Tracker to triage and update status.\n\nRegards,\nWIM App System',
      updatedAt,
      updatedBy,
    },
    {
      type: 'privacy_requests_due',
      label: NOTIFICATION_TYPE_META.privacy_requests_due.label,
      audience: 'Committee',
      subject: '[WIM POPIA] Data subject request nearing 30-day deadline',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease log a handling note and status update under Privacy requests.\n\nRegards,\nWIM POPIA Lead',
      updatedAt,
      updatedBy,
    },
    {
      type: 'missing_documents',
      label: NOTIFICATION_TYPE_META.missing_documents.label,
      audience: 'Committee',
      subject: '[WIM] Confirmed sponsor missing MOU or Invoice',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nUpload the signed MOU or tax invoice under Documents \u2192 Missing documents.\n\nRegards,\nWIM Finance & Sponsorship Desk',
      updatedAt,
      updatedBy,
    },
    {
      type: 'reports_outstanding',
      label: NOTIFICATION_TYPE_META.reports_outstanding.label,
      audience: 'Committee',
      subject: '[WIM] Sponsor Impact Reports outstanding',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nGenerate and mark impact reports Sent from each sponsor\u2019s drawer or bulk export.\n\nRegards,\nWIM Sponsorship Office',
      updatedAt,
      updatedBy,
    },
    {
      type: 'checkin_due_soon',
      label: NOTIFICATION_TYPE_META.checkin_due_soon.label,
      audience: 'Mentor / Mentee',
      subject: 'WIM Mentorship: Your next check-in is due soon',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nWhen you have caught up, please log a quick 1-minute check-in on your WIM Mentorship Portal.\n\nWarm regards,\n{{senderName}}\nWIM Mentorship Committee',
      updatedAt,
      updatedBy,
    },
    {
      type: 'checkin_overdue',
      label: NOTIFICATION_TYPE_META.checkin_overdue.label,
      audience: 'Mentor / Mentee',
      subject: 'WIM Mentorship Check-in Reminder',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nPlease sign in to your WIM Mentorship Portal to log your latest check-in, or toggle "I need help from the committee" if you need support.\n\nWarm regards,\n{{senderName}}\nWIM Mentorship Committee',
      updatedAt,
      updatedBy,
    },
    {
      type: 'mentorship_lead_message',
      label: NOTIFICATION_TYPE_META.mentorship_lead_message.label,
      audience: 'Mentor / Mentee',
      subject: 'Message from WIM Mentorship Lead',
      body: 'Hi {{recipientName}},\n\n{{message}}\n\nBest wishes,\n{{senderName}}\nWIM Mentorship Lead, Wits SMES',
      updatedAt,
      updatedBy,
    },
  ];
}

function buildSeedStoredNotifications(): AppNotification[] {
  const today = getTodayIsoDate();
  return [
    {
      id: 'notif_seed_mentor_welcome',
      type: 'mentorship_lead_message',
      title: 'Check-in window open for 2026/27 cycle',
      message:
        'Hi Nomsa, thank you for mentoring Ayanda this cycle! Please log a brief check-in note after your next campus or Teams catch-up.',
      createdAt: `${shiftIsoDate(today, -2)}T09:30:00.000Z`,
      targetRoute: 'portal-checkin',
      allowedRoles: ['Mentor'],
      recipientEmail: 'nomsa.dlamini.sample@example.invalid',
      recipientName: 'Nomsa Dlamini (Sample)',
      senderName: 'WIM Mentorship Lead',
      isOptionalProgrammeEmail: true,
      actionLabel: 'Log check-in',
    },
    {
      id: 'notif_seed_mentee_welcome',
      type: 'mentorship_lead_message',
      title: 'Tip from WIM Mentorship Lead',
      message:
        'Hi Ayanda, remember you can download an .ics calendar reminder for your next session with Nomsa or flag "I need help" anytime.',
      createdAt: `${shiftIsoDate(today, -1)}T11:15:00.000Z`,
      targetRoute: 'portal-pairing',
      allowedRoles: ['Mentee'],
      recipientEmail: 'ayanda.sithole.sample@example.invalid',
      recipientName: 'Ayanda Sithole (Sample)',
      senderName: 'WIM Mentorship Lead',
      isOptionalProgrammeEmail: true,
      actionLabel: 'Open My Pairing',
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

function buildDefaultPrefsForUser(uid: string): UserNotificationPreferences {
  const channels = {} as Record<NotificationType, { inApp: boolean; email: boolean }>;
  ALL_NOTIFICATION_TYPES.forEach((t) => {
    channels[t] = { inApp: true, email: true };
  });
  return {
    uid,
    digestFrequency: 'Weekly',
    channels,
    updatedAt: new Date().toISOString(),
  };
}

class LocalNotificationService {
  private listeners = new Set<() => void>();

  private notifyListeners(): void {
    this.listeners.forEach((cb) => cb());
  }

  notifyRefresh(): void {
    this.notifyListeners();
  }

  subscribe(onChange: () => void): () => void {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }

  /* =========================================================
     USER PREFERENCES
     ========================================================= */

  getPreferences(uid: string): UserNotificationPreferences {
    const all = loadJson<Record<string, UserNotificationPreferences>>(STORAGE_KEYS.PREFS, {});
    const existing = all[uid];
    const base = buildDefaultPrefsForUser(uid);
    if (!existing) return base;
    return {
      ...base,
      ...existing,
      channels: {
        ...base.channels,
        ...(existing.channels || {}),
      },
    };
  }

  async savePreferences(
    actor: AuthUser,
    updates: Partial<Pick<UserNotificationPreferences, 'digestFrequency' | 'channels'>>
  ): Promise<UserNotificationPreferences> {
    const all = loadJson<Record<string, UserNotificationPreferences>>(STORAGE_KEYS.PREFS, {});
    const current = this.getPreferences(actor.uid);
    const next: UserNotificationPreferences = {
      ...current,
      digestFrequency: updates.digestFrequency ?? current.digestFrequency,
      channels: updates.channels ?? current.channels,
      updatedAt: new Date().toISOString(),
    };
    all[actor.uid] = next;
    saveJson(STORAGE_KEYS.PREFS, all);
    this.notifyListeners();
    return next;
  }

  /* =========================================================
     READ STATE PER USER
     ========================================================= */

  getReadIds(uid: string): Set<string> {
    const map = loadJson<Record<string, string[]>>(STORAGE_KEYS.READ_IDS, {});
    return new Set(Array.isArray(map[uid]) ? map[uid] : []);
  }

  async markAsRead(uid: string, notificationId: string): Promise<void> {
    const map = loadJson<Record<string, string[]>>(STORAGE_KEYS.READ_IDS, {});
    const set = new Set(Array.isArray(map[uid]) ? map[uid] : []);
    set.add(notificationId);
    map[uid] = Array.from(set).slice(-300);
    saveJson(STORAGE_KEYS.READ_IDS, map);
    this.notifyListeners();
  }

  async markAllAsRead(uid: string, notificationIds: string[]): Promise<void> {
    const map = loadJson<Record<string, string[]>>(STORAGE_KEYS.READ_IDS, {});
    const set = new Set(Array.isArray(map[uid]) ? map[uid] : []);
    notificationIds.forEach((id) => set.add(id));
    map[uid] = Array.from(set).slice(-300);
    saveJson(STORAGE_KEYS.READ_IDS, map);
    this.notifyListeners();
  }

  /* =========================================================
     EMAIL TEMPLATES (CHAIRPERSON EDITABLE)
     ========================================================= */

  getEmailTemplates(): EmailTemplateConfig[] {
    const saved = loadJson<EmailTemplateConfig[] | null>(STORAGE_KEYS.TEMPLATES, null);
    const defaults = buildDefaultTemplates();
    if (!saved || !Array.isArray(saved)) {
      saveJson(STORAGE_KEYS.TEMPLATES, defaults);
      return defaults;
    }
    const byType = new Map(saved.map((t) => [t.type, t]));
    return defaults.map((d) => ({ ...d, ...(byType.get(d.type) ?? {}) }));
  }

  async updateEmailTemplate(
    actor: AuthUser,
    type: NotificationType,
    updates: { subject: string; body: string }
  ): Promise<EmailTemplateConfig[]> {
    if (actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can edit email templates.');
    }
    if (!updates.subject.trim() || !updates.body.trim()) {
      throw new Error('Subject and email body cannot be empty.');
    }
    const list = this.getEmailTemplates().map((tpl) =>
      tpl.type === type
        ? {
            ...tpl,
            subject: updates.subject.trim(),
            body: updates.body.trim(),
            updatedAt: new Date().toISOString(),
            updatedBy: actor.displayName,
          }
        : tpl
    );
    saveJson(STORAGE_KEYS.TEMPLATES, list);
    this.notifyListeners();
    return list;
  }

  /* =========================================================
     STORED DIRECT MESSAGES / REMINDERS
     ========================================================= */

  private readStoredItems(): AppNotification[] {
    const raw = loadJson<AppNotification[] | null>(STORAGE_KEYS.STORED_ITEMS, null);
    if (!raw) {
      const seeded = buildSeedStoredNotifications();
      saveJson(STORAGE_KEYS.STORED_ITEMS, seeded);
      return seeded;
    }
    return Array.isArray(raw) ? raw : [];
  }

  private writeStoredItems(items: AppNotification[]): void {
    saveJson(STORAGE_KEYS.STORED_ITEMS, items.slice(0, 200));
    this.notifyListeners();
  }

  /**
   * Sends an in-app notification from the Mentorship Lead (or Chairperson) to the mentor
   * and mentees of an overdue pairing, and checks POPIA email consent before offering email dispatch.
   */
  async sendOverdueCheckInReminder(
    actor: AuthUser,
    params: {
      pairing: MentorshipPairing;
      mentor?: MentorshipPerson;
      mentees: MentorshipPerson[];
      daysSinceLast: number;
      overdueDaysThreshold: number;
    }
  ): Promise<{
    sentCount: number;
    emailPreviews: EmailDispatchPreview[];
  }> {
    if (actor.role !== 'Chairperson' && actor.role !== 'Mentorship Lead') {
      throw new Error('Only the Mentorship Lead or Chairperson can send check-in reminders.');
    }

    const recipients = [params.mentor, ...params.mentees].filter(
      (p): p is MentorshipPerson => Boolean(p && !p.anonymised)
    );
    if (recipients.length === 0) {
      throw new Error('No active participant recipients found for this pairing.');
    }

    const now = new Date().toISOString();
    const newItems: AppNotification[] = [];
    const emailPreviews: EmailDispatchPreview[] = [];

    for (const person of recipients) {
      const notif: AppNotification = {
        id: generateId('notif'),
        type: 'mentorship_lead_message',
        title: `Check-in reminder (${params.pairing.cycle})`,
        message: `Hi ${person.fullName.split(' ')[0]}, your mentorship pairing is at ${params.daysSinceLast} days since its last check-in (target ${params.overdueDaysThreshold} days). Please log a brief check-in when you connect.`,
        createdAt: now,
        targetRoute: 'portal-checkin',
        targetEntityId: params.pairing.id,
        allowedRoles: [person.role === 'mentor' ? 'Mentor' : 'Mentee'],
        recipientEmail: person.email,
        recipientName: person.fullName,
        senderName: actor.displayName,
        isOptionalProgrammeEmail: true,
        actionLabel: 'Log check-in',
      };
      newItems.push(notif);

      emailPreviews.push(this.buildEmailPreview(notif, actor));
    }

    const existing = this.readStoredItems();
    this.writeStoredItems([...newItems, ...existing]);

    return {
      sentCount: newItems.length,
      emailPreviews,
    };
  }

  /* =========================================================
     POPIA CONSENT CHECK + EMAIL PREVIEW / CLOUD FUNCTION STUB
     ========================================================= */

  checkRecipientProgrammeEmailConsent(recipientEmail?: string, recipientUid?: string): {
    allowed: boolean;
    reason: string;
  } {
    const normalizedEmail = recipientEmail?.trim().toLowerCase() || '';
    const consents = [] as ReturnType<typeof privacyRepository.getConsentForUser>[];
    if (recipientUid) {
      const byUid = privacyRepository.getConsentForUser(recipientUid);
      if (byUid) consents.push(byUid);
    }

    // Also inspect all saved consent records by email
    try {
      const raw = window.localStorage.getItem('wim_privacy_consents_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Array<{
          uid: string;
          email: string;
          programmeEmailsConsent: boolean;
        }>;
        const match = parsed.find(
          (c) =>
            (recipientUid && c.uid === recipientUid) ||
            (normalizedEmail && c.email?.trim().toLowerCase() === normalizedEmail)
        );
        if (match) {
          return match.programmeEmailsConsent
            ? {
                allowed: true,
                reason: 'Recipient opted in to programme & reminder emails under POPIA consent.',
              }
            : {
                allowed: false,
                reason:
                  'Blocked by POPIA consent: recipient has NOT opted in to optional programme emails.',
              };
        }
      }
    } catch {
      // ignore storage read error
    }

    if (consents[0]) {
      return consents[0].programmeEmailsConsent
        ? {
            allowed: true,
            reason: 'Recipient opted in to programme & reminder emails.',
          }
        : {
            allowed: false,
            reason: 'Blocked by POPIA consent: optional programme emails are disabled.',
          };
    }

    return {
      allowed: false,
      reason:
        'No POPIA programme-email opt-in recorded for this recipient yet (optional reminders paused by default).',
    };
  }

  buildEmailPreview(notification: AppNotification, viewer: AuthUser): EmailDispatchPreview {
    const templates = this.getEmailTemplates();
    const tpl = templates.find((t) => t.type === notification.type) ?? templates[0];

    const toEmail = notification.recipientEmail || viewer.email;
    const toName = notification.recipientName || viewer.displayName;
    const senderName = notification.senderName || 'WIM Committee';

    const vars: Record<string, string> = {
      '{{recipientName}}': toName,
      '{{title}}': notification.title,
      '{{message}}': notification.message,
      '{{senderName}}': senderName,
    };

    let subject = tpl.subject;
    let body = tpl.body;
    Object.entries(vars).forEach(([k, v]) => {
      subject = subject.split(k).join(v);
      body = body.split(k).join(v);
    });

    // Respect consent for optional programme / participant emails and current user's own email digest opt-in
    let consentAllowed = true;
    let consentReason = 'Operational committee notice.';

    if (notification.isOptionalProgrammeEmail || isParticipantRole(viewer.role)) {
      const check = this.checkRecipientProgrammeEmailConsent(
        toEmail,
        notification.recipientUid ?? (toEmail === viewer.email ? viewer.uid : undefined)
      );
      consentAllowed = check.allowed;
      consentReason = check.reason;
    } else if (toEmail.toLowerCase() === viewer.email.toLowerCase()) {
      const viewerConsent = privacyRepository.getConsentForUser(viewer.uid);
      if (viewerConsent && !viewerConsent.programmeEmailsConsent) {
        consentAllowed = false;
        consentReason =
          'Your optional programme emails consent is currently off (can be updated in Privacy).';
      }
    }

    const mailtoHref = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    return {
      toEmail,
      toName,
      subject,
      body,
      mailtoHref,
      consentAllowed,
      consentReason,
    };
  }

  /* =========================================================
     ROLE-SCOPED NOTIFICATION FEED BUILDER
     ========================================================= */

  getNotificationsForCommitteeUser(
    actor: AuthUser,
    context: {
      sponsors: Sponsor[];
      applications: MentorshipApplication[];
      pairings: MentorshipPairing[];
      checkIns: MentorshipCheckIn[];
      reMatchRequests?: ReMatchRequest[];
      openFeedbackCount?: number;
      mentorshipSettings: MentorshipSettings;
      privacyRequests: DataSubjectRequest[];
    }
  ): AppNotification[] {
    if (isParticipantRole(actor.role)) return [];

    const perms = getPermissionsForUser(actor);
    const prefs = this.getPreferences(actor.uid);
    const allowedSet = new Set(getAllowedNotificationTypesForUser(actor));
    const today = getTodayIsoDate();
    const activeCycle = context.mentorshipSettings.activeCycle;
    const feed: AppNotification[] = [];

    // 1. Overdue sponsor follow-ups (Chairperson only)
    if (allowedSet.has('overdue_followups') && perms.canViewFollowUps) {
      const overdueSponsors = context.sponsors.filter(
        (s) => !s.anonymised && s.nextFollowUpDate && s.nextFollowUpDate <= today
      );
      if (overdueSponsors.length > 0) {
        feed.push({
          id: `live_overdue_followups_${overdueSponsors.length}_${today}`,
          type: 'overdue_followups',
          title: `${overdueSponsors.length} sponsor follow-up${overdueSponsors.length === 1 ? '' : 's'} due or overdue`,
          message: `Top priority: ${overdueSponsors
            .slice(0, 3)
            .map((s) => s.companyName)
            .join(', ')}${overdueSponsors.length > 3 ? ` +${overdueSponsors.length - 3} more` : ''}.`,
          createdAt: new Date().toISOString(),
          targetRoute: 'followups',
          allowedRoles: ['Chairperson'],
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'Open Follow-ups',
        });
      }
    }

    // 2. Renewals due (Chairperson, Treasurer, Sponsorship Officer, Committee)
    if (allowedSet.has('renewals_due') && perms.canViewRenewals) {
      const dueCount = getDueRenewalsCount(context.sponsors, today);
      if (dueCount > 0) {
        feed.push({
          id: `live_renewals_due_${dueCount}_${today}`,
          type: 'renewals_due',
          title: `${dueCount} sponsor renewal${dueCount === 1 ? '' : 's'} in window or overdue`,
          message: 'Review upcoming 30/60/90-day and overdue sponsorship renewals.',
          createdAt: new Date().toISOString(),
          targetRoute: 'renewals',
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'Open Renewals',
        });
      }
    }

    // 3. Mentorship applications waiting for review
    if (allowedSet.has('applications_waiting')) {
      const waiting = context.applications.filter(
        (a) =>
          a.cycle === activeCycle &&
          !a.anonymised &&
          (a.status === 'Applied' || a.status === 'Under review' || a.status === 'Interview needed')
      );
      if (waiting.length > 0) {
        feed.push({
          id: `live_apps_waiting_${waiting.length}_${activeCycle}`,
          type: 'applications_waiting',
          title: `${waiting.length} mentorship application${waiting.length === 1 ? '' : 's'} awaiting review`,
          message: `Pending review in cycle ${activeCycle} (${waiting
            .slice(0, 2)
            .map((a) => a.fullName)
            .join(', ')}${waiting.length > 2 ? '...' : ''}).`,
          createdAt: new Date().toISOString(),
          targetRoute: 'mentorship-applications',
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'Review Applications',
        });
      }
    }

    // 4. Flagged "I need help" check-ins
    if (allowedSet.has('flagged_checkins')) {
      const cyclePairingIds = new Set(
        context.pairings.filter((p) => p.cycle === activeCycle).map((p) => p.id)
      );
      const flagged = context.checkIns.filter(
        (c) => c.issueFlagged && cyclePairingIds.has(c.pairingId)
      );
      if (flagged.length > 0) {
        feed.push({
          id: `live_flagged_checkins_${flagged.length}_${activeCycle}`,
          type: 'flagged_checkins',
          title: `${flagged.length} flagged "I need help" check-in${flagged.length === 1 ? '' : 's'}`,
          message: `Latest flag logged on ${formatDisplayDate(flagged[0].date)} by ${flagged[0].loggedBy}.`,
          createdAt: flagged[0].createdAt || new Date().toISOString(),
          targetRoute: 'mentorship-checkins',
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'View Check-ins',
        });
      }
    }

    // 4b. Open / paused mentorship re-match requests (Chairperson & Mentorship Lead ONLY)
    if (
      allowedSet.has('rematch_requests') &&
      perms.canManageReMatchQueue &&
      context.reMatchRequests
    ) {
      const activeRequests = context.reMatchRequests.filter(
        (r) => r.cycle === activeCycle && r.status !== 'Resolved'
      );
      if (activeRequests.length > 0) {
        feed.push({
          id: `live_rematch_requests_${activeRequests.length}_${activeCycle}`,
          type: 'rematch_requests',
          title: `${activeRequests.length} mentorship re-match request${activeRequests.length === 1 ? '' : 's'} open`,
          message: `Needs sensitive review in cycle ${activeCycle} (private reasons hidden from other partners).`,
          createdAt: activeRequests[0].createdAt || new Date().toISOString(),
          targetRoute: 'mentorship-pairings',
          allowedRoles: ['Chairperson', 'Mentorship Lead'],
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'Open Re-match Queue',
        });
      }
    }

    // 4c. New feedback submissions (Chairperson ONLY)
    if (
      allowedSet.has('new_feedback') &&
      perms.canManageFeedbackInbox &&
      typeof context.openFeedbackCount === 'number' &&
      context.openFeedbackCount > 0
    ) {
      feed.push({
        id: `live_new_feedback_${context.openFeedbackCount}`,
        type: 'new_feedback',
        title: `${context.openFeedbackCount} new feedback submission${context.openFeedbackCount === 1 ? '' : 's'}`,
        message: 'Anonymous bug reports, suggestions, or questions await triage in your Feedback inbox.',
        createdAt: new Date().toISOString(),
        targetRoute: 'feedback',
        allowedRoles: ['Chairperson'],
        recipientEmail: actor.email,
        recipientName: actor.displayName,
        actionLabel: 'Open Feedback Inbox',
      });
    }

    // 5. Privacy requests nearing due date (Chairperson only)
    if (allowedSet.has('privacy_requests_due') && perms.canManagePrivacyRequests) {
      const urgentReqs = context.privacyRequests.filter((r) => {
        if (r.status === 'Completed' || r.status === 'Declined') return false;
        return isRequestOverdue(r, today) || getDaysRemainingForRequest(r.dueDate, today) <= 7;
      });
      if (urgentReqs.length > 0) {
        feed.push({
          id: `live_privacy_due_${urgentReqs.length}_${today}`,
          type: 'privacy_requests_due',
          title: `${urgentReqs.length} POPIA privacy request${urgentReqs.length === 1 ? '' : 's'} urgent or overdue`,
          message: `${urgentReqs[0].requesterName} (${urgentReqs[0].type}) due ${formatDisplayDate(urgentReqs[0].dueDate)}.`,
          createdAt: new Date().toISOString(),
          targetRoute: 'privacy-requests',
          allowedRoles: ['Chairperson'],
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'Open Privacy requests',
        });
      }
    }

    // 6. Missing sponsor documents (MOU / Invoice)
    if (allowedSet.has('missing_documents') && perms.canViewDocuments) {
      const missing = documentRepository.computeMissingDocuments(context.sponsors);
      const roleFilteredMissing = missing.filter((m) => {
        if (actor.role === 'Treasurer') return m.missingInvoice;
        if (actor.role === 'Sponsorship Officer') return m.missingMou;
        return true;
      });
      if (roleFilteredMissing.length > 0) {
        feed.push({
          id: `live_missing_docs_${roleFilteredMissing.length}_${actor.role}`,
          type: 'missing_documents',
          title: `${roleFilteredMissing.length} confirmed sponsor${roleFilteredMissing.length === 1 ? '' : 's'} missing documents`,
          message: `${roleFilteredMissing
            .slice(0, 2)
            .map((m) => m.sponsorName)
            .join(', ')}${roleFilteredMissing.length > 2 ? ` +${roleFilteredMissing.length - 2} more` : ''}.`,
          createdAt: new Date().toISOString(),
          targetRoute: 'documents',
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'View Missing docs',
        });
      }
    }

    // 7. Reports outstanding
    if (allowedSet.has('reports_outstanding') && perms.canViewSponsorReports) {
      const outstanding = reportRepository.getReportsOutstandingCount(
        context.sponsors,
        activeCycle
      );
      if (outstanding > 0) {
        feed.push({
          id: `live_reports_outstanding_${outstanding}_${activeCycle}`,
          type: 'reports_outstanding',
          title: `${outstanding} impact report${outstanding === 1 ? '' : 's'} outstanding (${activeCycle})`,
          message: 'Confirmed sponsors still have Not started or Draft impact reports.',
          createdAt: new Date().toISOString(),
          targetRoute: 'sponsors',
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          actionLabel: 'View Sponsors',
        });
      }
    }

    return feed.filter((item) => prefs.channels[item.type]?.inApp !== false);
  }

  getNotificationsForParticipant(
    actor: AuthUser,
    context: {
      person: MentorshipPerson | null;
      pairing: MentorshipPairing | null;
      checkIns: MentorshipCheckIn[];
      settings: MentorshipSettings;
    }
  ): AppNotification[] {
    if (!isParticipantRole(actor.role)) return [];

    const prefs = this.getPreferences(actor.uid);
    const today = getTodayIsoDate();
    const feed: AppNotification[] = [];
    const normalizedEmail = actor.email.trim().toLowerCase();

    if (context.pairing && context.pairing.status === 'active') {
      const overdueStatus = getPairingOverdueStatus(
        context.pairing,
        context.checkIns,
        context.settings.overdueDaysThreshold,
        today
      );
      const daysRemaining = context.settings.overdueDaysThreshold - overdueStatus.daysSinceLast;
      if (overdueStatus.isOverdue && prefs.channels.checkin_overdue?.inApp !== false) {
        feed.push({
          id: `portal_overdue_${context.pairing.id}_${today}`,
          type: 'checkin_overdue',
          title: 'Mentorship check-in overdue',
          message: `It has been ${overdueStatus.daysSinceLast} days since your last pairing check-in (target interval: ${context.settings.overdueDaysThreshold} days).`,
          createdAt: new Date().toISOString(),
          targetRoute: 'portal-checkin',
          allowedRoles: [actor.role],
          recipientUid: actor.uid,
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          isOptionalProgrammeEmail: true,
          actionLabel: 'Log check-in',
        });
      } else if (
        !overdueStatus.isOverdue &&
        daysRemaining <= 7 &&
        prefs.channels.checkin_due_soon?.inApp !== false
      ) {
        feed.push({
          id: `portal_due_soon_${context.pairing.id}_${today}`,
          type: 'checkin_due_soon',
          title: 'Check-in due soon',
          message: `Your next mentorship check-in is due within ${Math.max(1, daysRemaining)} day(s).`,
          createdAt: new Date().toISOString(),
          targetRoute: 'portal-checkin',
          allowedRoles: [actor.role],
          recipientUid: actor.uid,
          recipientEmail: actor.email,
          recipientName: actor.displayName,
          isOptionalProgrammeEmail: true,
          actionLabel: 'Log check-in',
        });
      }
    }

    // Stored messages strictly scoped to this participant (never expose another person's messages)
    const stored = this.readStoredItems().filter((item) => {
      if (item.type !== 'mentorship_lead_message') return false;
      if (prefs.channels.mentorship_lead_message?.inApp === false) return false;
      if (item.recipientUid && item.recipientUid === actor.uid) return true;
      if (item.recipientEmail && item.recipientEmail.trim().toLowerCase() === normalizedEmail) {
        return true;
      }
      return false;
    });

    return [...feed, ...stored].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export const notificationService = new LocalNotificationService();
