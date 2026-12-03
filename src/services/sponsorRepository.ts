import {
  ContactChannel,
  ContactLogEntry,
  Sponsor,
  SponsorInput,
} from '../types/sponsor';
import {
  addMonthsIso,
  generateId,
  getTodayIsoDate,
  shiftIsoDate,
} from '../utils/formatters';

export interface NewContactLogInput {
  date: string;
  note: string;
  channel?: ContactChannel;
  loggedByUid?: string;
  loggedByName?: string;
}

export interface UpdateContactLogInput {
  date: string;
  note: string;
  channel?: ContactChannel;
}

/**
 * Repository interface separating persistence logic from React UI components.
 * To migrate from localStorage to Firebase Firestore or another backend later,
 * implement this interface and swap the exported `sponsorRepository` instance.
 */
export interface SponsorRepository {
  getAll(): Promise<Sponsor[]>;
  subscribe(
    onData: (sponsors: Sponsor[]) => void,
    onError?: (error: Error) => void
  ): () => void;
  create(input: SponsorInput): Promise<Sponsor>;
  update(id: string, updates: Partial<SponsorInput>): Promise<Sponsor>;
  delete(id: string): Promise<void>;
  addContactLog(sponsorId: string, entry: NewContactLogInput): Promise<Sponsor>;
  updateContactLog(
    sponsorId: string,
    logId: string,
    updates: UpdateContactLogInput
  ): Promise<Sponsor>;
  deleteContactLog(sponsorId: string, logId: string): Promise<Sponsor>;
  bulkImport(
    incoming: SponsorInput[],
    mode: 'add' | 'merge'
  ): Promise<{ sponsors: Sponsor[]; added: number; updated: number }>;
  anonymiseSponsor(id: string): Promise<Sponsor>;
  deleteSponsorsBulk(ids: string[]): Promise<void>;
  clearAll(): Promise<void>;
  resetSampleData(): Promise<Sponsor[]>;
}

const STORAGE_KEY = 'wim_sponsor_tracker_v1_sponsors';
const INITIALIZED_KEY = 'wim_sponsor_tracker_v1_initialized';

/**
 * Recalculates first/last contacted dates from contact logs while preserving
 * manual dates if logs do not span wider.
 */
function syncDatesFromLogs(
  logs: ContactLogEntry[],
  fallbackFirst: string,
  fallbackLast: string
): { dateFirstContacted: string; dateLastContacted: string } {
  if (logs.length === 0) {
    return {
      dateFirstContacted: fallbackFirst,
      dateLastContacted: fallbackLast,
    };
  }
  const sortedDates = logs
    .map((l) => l.date)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  if (sortedDates.length === 0) {
    return {
      dateFirstContacted: fallbackFirst,
      dateLastContacted: fallbackLast,
    };
  }
  return {
    dateFirstContacted: sortedDates[0],
    dateLastContacted: sortedDates[sortedDates.length - 1],
  };
}

/**
 * Creates realistic starter data for Women in Mining at Wits so first-time
 * committee users can immediately see follow-up alerts, status totals, and logs.
 */
function createStarterSponsors(): Sponsor[] {
  const today = getTodayIsoDate();
  const nowIso = new Date().toISOString();

  return [
    {
      id: generateId('sp'),
      companyName: 'Anglo American Platinum',
      contactPerson: 'Thandiwe Nkosi',
      email: 'thandiwe.nkosi@angloamerican.com',
      phone: '+27 11 373 6111',
      additionalContacts: [
        {
          id: generateId('ct'),
          name: 'Kagiso Molefe',
          role: 'Graduate Recruitment Lead',
          email: 'kagiso.molefe@angloamerican.com',
          phone: '+27 11 373 6240',
        },
      ],
      status: 'In discussion',
      dateFirstContacted: shiftIsoDate(today, -18),
      dateLastContacted: shiftIsoDate(today, -5),
      nextFollowUpDate: shiftIsoDate(today, -2), // Overdue
      amountRequested: 75000,
      amountConfirmed: 0,
      eventPurpose: 'Annual WIM Gala & Networking Dinner',
      sponsorshipTier: 'Gold',
      paymentStage: 'Proposal sent',
      deliverables: 'Keynote speaker slot, Gold table (10 seats), logo on Gala programme',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Interested in gold-tier table sponsorship and sending 2 senior metallurgists as speakers.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -18),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Sent formal sponsorship prospectus and Wits WIM 2026 impact deck.',
          createdAt: nowIso,
        },
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -5),
          channel: 'Meeting',
          loggedByName: 'WIM Committee Lead',
          note: 'Had 15-min Teams call; CSI committee reviewing R75k allocation.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Sibanye-Stillwater',
      contactPerson: 'Johan van der Merwe',
      email: 'johan.vandermerwe@sibanyestillwater.com',
      phone: '+27 11 278 9600',
      additionalContacts: [],
      status: 'Awaiting reply',
      dateFirstContacted: shiftIsoDate(today, -10),
      dateLastContacted: shiftIsoDate(today, -7),
      nextFollowUpDate: today, // Due today
      amountRequested: 50000,
      amountConfirmed: 0,
      eventPurpose: 'Mine Site Visit & Safety Workshop',
      sponsorshipTier: 'Silver',
      paymentStage: 'Proposal sent',
      deliverables: 'Coach branding, student PPE sponsor acknowledgement',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Requested transport and PPE sponsorship for 40 second-year mining engineering students.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -10),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Emailed graduate recruitment lead with site visit dates.',
          createdAt: nowIso,
        },
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -7),
          channel: 'Call',
          loggedByName: 'WIM Committee Lead',
          note: 'Called office; assistant confirmed proposal is on his desk.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Exxaro Resources',
      contactPerson: 'Nomsa Dlamini',
      email: 'nomsa.dlamini@exxaro.com',
      phone: '+27 12 307 5000',
      additionalContacts: [
        {
          id: generateId('ct'),
          name: 'Refilwe Sithole',
          role: 'CSI Finance Coordinator',
          email: 'refilwe.sithole@exxaro.com',
          phone: '',
        },
      ],
      status: 'Confirmed',
      dateFirstContacted: shiftIsoDate(today, -32),
      dateLastContacted: shiftIsoDate(today, -3),
      nextFollowUpDate: shiftIsoDate(today, 9),
      confirmationDate: shiftIsoDate(today, -345),
      renewalDate: shiftIsoDate(today, 20), // Due in 30 days
      amountRequested: 60000,
      amountConfirmed: 60000,
      eventPurpose: 'Annual WIM Gala & Networking Dinner',
      sponsorshipTier: 'Gold',
      paymentStage: 'MOU signed',
      deliverables: 'Gold table, banner placement at Senate House foyer, LinkedIn thank-you post',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Signed MOU received. Follow up next week with Wits Finance banking letter for EFT.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -32),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Initial outreach via Wits alumni network.',
          createdAt: nowIso,
        },
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -3),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Received signed sponsorship confirmation letter for R60,000.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Impala Platinum (Implats)',
      contactPerson: 'Lerato Mokoena',
      email: 'lerato.mokoena@implats.co.za',
      phone: '+27 11 731 9000',
      additionalContacts: [],
      status: 'Confirmed',
      dateFirstContacted: shiftIsoDate(today, -25),
      dateLastContacted: shiftIsoDate(today, -8),
      nextFollowUpDate: '',
      confirmationDate: shiftIsoDate(today, -315),
      renewalDate: shiftIsoDate(today, 50), // Due in 60 days
      amountRequested: 35000,
      amountConfirmed: 30000,
      eventPurpose: 'First-Year Mentorship & Bursary Drive',
      sponsorshipTier: 'Silver',
      paymentStage: 'Paid / Received',
      deliverables: 'Logo on welcome packs, mentorship opening remarks',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Confirmed R30k toward mentorship packs and student orientation. EFT settled.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -8),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Confirmed R30,000 contribution; requested logo files for banner.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Sasol Mining',
      contactPerson: 'Ayanda Zulu',
      email: 'ayanda.zulu.sample@example.invalid',
      phone: '+27 10 344 5000',
      additionalContacts: [],
      status: 'Confirmed',
      dateFirstContacted: shiftIsoDate(today, -300),
      dateLastContacted: shiftIsoDate(today, -280),
      nextFollowUpDate: shiftIsoDate(today, 14),
      confirmationDate: shiftIsoDate(today, -285),
      renewalDate: shiftIsoDate(today, 80), // Due in 90 days
      amountRequested: 45000,
      amountConfirmed: 45000,
      eventPurpose: 'Women in STEM Career Expo',
      sponsorshipTier: 'Silver',
      paymentStage: 'Paid / Received',
      deliverables: 'Career Expo booth, engineering panel speaker slot, CV book access',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Annual Career Expo partner approaching 90-day renewal window.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -285),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Confirmed R45,000 Career Expo booth package.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Gold Fields South Deep',
      contactPerson: 'Mpho Mabena',
      email: 'mpho.mabena.sample@example.invalid',
      phone: '+27 11 562 9700',
      additionalContacts: [],
      status: 'Confirmed',
      dateFirstContacted: shiftIsoDate(today, -400),
      dateLastContacted: shiftIsoDate(today, -380),
      nextFollowUpDate: '',
      confirmationDate: shiftIsoDate(today, -385),
      renewalDate: shiftIsoDate(today, -18), // Overdue renewal
      amountRequested: 55000,
      amountConfirmed: 55000,
      eventPurpose: 'Mine Site Visit & Safety Workshop',
      sponsorshipTier: 'Gold',
      paymentStage: 'Paid / Received',
      deliverables: 'Underground safety tour host, transport grant, safety gear branding',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Last year site-visit partner; renewal date passed 18 days ago.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -380),
          channel: 'Meeting',
          loggedByName: 'WIM Committee Lead',
          note: 'Hosted 35 mining engineering students at South Deep.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'African Rainbow Minerals',
      contactPerson: 'Kabelo Modise',
      email: 'kabelo.modise.sample@example.invalid',
      phone: '+27 11 779 1300',
      additionalContacts: [],
      status: 'Confirmed',
      dateFirstContacted: shiftIsoDate(today, -480),
      dateLastContacted: shiftIsoDate(today, -450),
      nextFollowUpDate: '',
      confirmationDate: shiftIsoDate(today, -460),
      renewalDate: shiftIsoDate(today, -95), // Lapsed (>60 days past due)
      amountRequested: 40000,
      amountConfirmed: 40000,
      eventPurpose: 'First-Year Mentorship & Bursary Drive',
      sponsorshipTier: 'Bronze',
      paymentStage: 'Paid / Received',
      deliverables: 'Mentorship handbook acknowledgement, orientation snack sponsor',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Previous-cycle partner whose renewal lapsed 3 months ago — ready for re-approach.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -450),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Completed 2025 mentorship handbook sponsorship.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Harmony Gold',
      contactPerson: 'Pieter Botha',
      email: 'pieter.botha@harmony.co.za',
      phone: '+27 11 411 2000',
      additionalContacts: [],
      status: 'Not contacted',
      dateFirstContacted: '',
      dateLastContacted: '',
      nextFollowUpDate: shiftIsoDate(today, 3),
      amountRequested: 45000,
      amountConfirmed: 0,
      eventPurpose: 'Women in STEM Career Expo',
      sponsorshipTier: 'Silver',
      paymentStage: 'Not applicable',
      deliverables: 'Expo booth & student CV book access',
      documentUrl: '',
      assignedToName: '',
      notes: 'Warm intro offered by Prof. Maseko in the School of Mining Engineering.',
      contactLogs: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Kumba Iron Ore',
      contactPerson: 'Zanele Khumalo',
      email: 'zanele.khumalo@angloamerican.com',
      phone: '+27 12 683 7000',
      additionalContacts: [],
      status: 'Declined',
      dateFirstContacted: shiftIsoDate(today, -21),
      dateLastContacted: shiftIsoDate(today, -12),
      nextFollowUpDate: '',
      amountRequested: 40000,
      amountConfirmed: 0,
      eventPurpose: 'Mine Site Visit & Safety Workshop',
      sponsorshipTier: 'None',
      paymentStage: 'Not applicable',
      deliverables: '',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Q4 CSI budget exhausted; invited us to re-apply in February cycle.',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -12),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Received polite decline email due to Q4 budget freeze.',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: generateId('sp'),
      companyName: 'Mponeng Drilling Services (Sample)',
      contactPerson: 'Sipho Radebe (Sample)',
      email: 'sipho.radebe.sample@example.invalid',
      phone: '+27 00 000 0910',
      additionalContacts: [],
      status: 'Declined',
      dateFirstContacted: shiftIsoDate(today, -1220),
      dateLastContacted: shiftIsoDate(today, -1185),
      nextFollowUpDate: '',
      amountRequested: 25000,
      amountConfirmed: 0,
      eventPurpose: 'Women in STEM Career Expo',
      sponsorshipTier: 'Bronze',
      paymentStage: 'Not applicable',
      deliverables: '',
      documentUrl: '',
      assignedToName: 'WIM Committee Lead',
      notes: 'Historical 2023 outreach; no activity for 3+ years (retention review sample).',
      contactLogs: [
        {
          id: generateId('log'),
          date: shiftIsoDate(today, -1185),
          channel: 'Email',
          loggedByName: 'WIM Committee Lead',
          note: 'Declined 2023 sponsorship cycle.',
          createdAt: `${shiftIsoDate(today, -1185)}T10:00:00.000Z`,
        },
      ],
      createdAt: `${shiftIsoDate(today, -1220)}T10:00:00.000Z`,
      updatedAt: `${shiftIsoDate(today, -1185)}T10:00:00.000Z`,
    },
  ];
}

/**
 * LocalStorage-backed implementation of SponsorRepository.
 */
class LocalStorageSponsorRepository implements SponsorRepository {
  private subscribers = new Set<(sponsors: Sponsor[]) => void>();

  private readRaw(): Sponsor[] {
    try {
      const initialized = window.localStorage.getItem(INITIALIZED_KEY);
      const raw = window.localStorage.getItem(STORAGE_KEY);

      if (!initialized && !raw) {
        const starter = createStarterSponsors();
        this.writeRaw(starter);
        window.localStorage.setItem(INITIALIZED_KEY, 'true');
        return starter;
      }

      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => ({
        ...item,
        amountRequested: Number(item.amountRequested) || 0,
        amountConfirmed: Number(item.amountConfirmed) || 0,
        additionalContacts: Array.isArray(item.additionalContacts) ? item.additionalContacts : [],
        sponsorshipTier: item.sponsorshipTier || 'None',
        paymentStage: item.paymentStage || 'Not applicable',
        deliverables: item.deliverables || '',
        documentUrl: item.documentUrl || '',
        assignedToName: item.assignedToName || '',
        assignedToUid: item.assignedToUid || undefined,
        dateFirstContacted: item.dateFirstContacted || '',
        dateLastContacted: item.dateLastContacted || '',
        nextFollowUpDate: item.nextFollowUpDate || '',
        confirmationDate: item.confirmationDate || '',
        renewalDate:
          item.renewalDate ||
          (item.confirmationDate ? addMonthsIso(item.confirmationDate, 12) : ''),
        contactLogs: Array.isArray(item.contactLogs) ? item.contactLogs : [],
      }));
    } catch (error) {
      console.error('Failed to read sponsors from localStorage:', error);
      throw new Error('Unable to load saved sponsor data from browser storage.');
    }
  }

  private writeRaw(sponsors: Sponsor[]): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sponsors));
      window.localStorage.setItem(INITIALIZED_KEY, 'true');
      this.subscribers.forEach((cb) => cb(sponsors));
    } catch (error) {
      console.error('Failed to write sponsors to localStorage:', error);
      throw new Error('Unable to save changes to browser storage. Check available storage space.');
    }
  }

  async getAll(): Promise<Sponsor[]> {
    return this.readRaw();
  }

  subscribe(
    onData: (sponsors: Sponsor[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    this.subscribers.add(onData);
    try {
      onData(this.readRaw());
    } catch (err) {
      if (onError) {
        onError(err instanceof Error ? err : new Error('Failed to load sponsors.'));
      }
    }

    return () => {
      this.subscribers.delete(onData);
    };
  }

  async create(input: SponsorInput): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const now = new Date().toISOString();
    const today = getTodayIsoDate();
    const confirmationDate =
      input.confirmationDate ||
      (input.status === 'Confirmed' ? today : '');
    const renewalDate =
      input.renewalDate ||
      (confirmationDate ? addMonthsIso(confirmationDate, 12) : '');

    const newSponsor: Sponsor = {
      ...input,
      id: generateId('sp'),
      confirmationDate,
      renewalDate,
      additionalContacts: input.additionalContacts ?? [],
      sponsorshipTier: input.sponsorshipTier ?? 'None',
      paymentStage: input.paymentStage ?? 'Not applicable',
      deliverables: input.deliverables ?? '',
      documentUrl: input.documentUrl ?? '',
      contactLogs: input.contactLogs ?? [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [newSponsor, ...sponsors];
    this.writeRaw(next);
    return newSponsor;
  }

  async update(id: string, updates: Partial<SponsorInput>): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const idx = sponsors.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new Error('Sponsor record not found.');
    }
    const existing = sponsors[idx];
    const nextStatus = updates.status ?? existing.status;
    let confirmationDate =
      updates.confirmationDate !== undefined
        ? updates.confirmationDate
        : existing.confirmationDate ?? '';
    if (nextStatus === 'Confirmed' && !confirmationDate) {
      confirmationDate = getTodayIsoDate();
    }
    let renewalDate =
      updates.renewalDate !== undefined
        ? updates.renewalDate
        : existing.renewalDate ?? '';
    if (!renewalDate && confirmationDate) {
      renewalDate = addMonthsIso(confirmationDate, 12);
    } else if (
      updates.confirmationDate &&
      updates.renewalDate === undefined &&
      !existing.renewalDate
    ) {
      renewalDate = addMonthsIso(confirmationDate, 12);
    }

    const updated: Sponsor = {
      ...existing,
      ...updates,
      confirmationDate,
      renewalDate,
      id,
      updatedAt: new Date().toISOString(),
    };
    const next = [...sponsors];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async delete(id: string): Promise<void> {
    const sponsors = this.readRaw();
    const next = sponsors.filter((s) => s.id !== id);
    this.writeRaw(next);
  }

  async addContactLog(sponsorId: string, entry: NewContactLogInput): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const idx = sponsors.findIndex((s) => s.id === sponsorId);
    if (idx === -1) {
      throw new Error('Sponsor record not found.');
    }

    const current = sponsors[idx];
    const newLog: ContactLogEntry = {
      id: generateId('log'),
      date: entry.date,
      note: entry.note.trim(),
      channel: entry.channel ?? 'Email',
      loggedByUid: entry.loggedByUid,
      loggedByName: entry.loggedByName,
      createdAt: new Date().toISOString(),
    };

    const updatedLogs = [newLog, ...current.contactLogs].sort((a, b) =>
      b.date.localeCompare(a.date)
    );

    const dateFirstContacted =
      !current.dateFirstContacted || entry.date < current.dateFirstContacted
        ? entry.date
        : current.dateFirstContacted;

    const dateLastContacted =
      !current.dateLastContacted || entry.date > current.dateLastContacted
        ? entry.date
        : current.dateLastContacted;

    const updated: Sponsor = {
      ...current,
      dateFirstContacted,
      dateLastContacted,
      contactLogs: updatedLogs,
      updatedAt: new Date().toISOString(),
    };

    const next = [...sponsors];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async updateContactLog(
    sponsorId: string,
    logId: string,
    updates: UpdateContactLogInput
  ): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const idx = sponsors.findIndex((s) => s.id === sponsorId);
    if (idx === -1) {
      throw new Error('Sponsor record not found.');
    }

    const current = sponsors[idx];
    const now = new Date().toISOString();
    const updatedLogs = current.contactLogs
      .map((entry) =>
        entry.id === logId
          ? {
              ...entry,
              date: updates.date,
              note: updates.note.trim(),
              channel: updates.channel ?? entry.channel,
              updatedAt: now,
            }
          : entry
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    const { dateFirstContacted, dateLastContacted } = syncDatesFromLogs(
      updatedLogs,
      current.dateFirstContacted,
      current.dateLastContacted
    );

    const updated: Sponsor = {
      ...current,
      dateFirstContacted,
      dateLastContacted,
      contactLogs: updatedLogs,
      updatedAt: now,
    };

    const next = [...sponsors];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async deleteContactLog(sponsorId: string, logId: string): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const idx = sponsors.findIndex((s) => s.id === sponsorId);
    if (idx === -1) {
      throw new Error('Sponsor record not found.');
    }

    const current = sponsors[idx];
    const updatedLogs = current.contactLogs.filter((entry) => entry.id !== logId);
    const { dateFirstContacted, dateLastContacted } = syncDatesFromLogs(
      updatedLogs,
      current.dateFirstContacted,
      current.dateLastContacted
    );

    const updated: Sponsor = {
      ...current,
      dateFirstContacted,
      dateLastContacted,
      contactLogs: updatedLogs,
      updatedAt: new Date().toISOString(),
    };

    const next = [...sponsors];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async bulkImport(
    incoming: SponsorInput[],
    mode: 'add' | 'merge'
  ): Promise<{ sponsors: Sponsor[]; added: number; updated: number }> {
    const existing = this.readRaw();
    const now = new Date().toISOString();
    let added = 0;
    let updated = 0;

    if (mode === 'add') {
      const created = incoming.map((item) => {
        added += 1;
        return {
          ...item,
          id: generateId('sp'),
          additionalContacts: item.additionalContacts ?? [],
          sponsorshipTier: item.sponsorshipTier ?? 'None',
          paymentStage: item.paymentStage ?? 'Not applicable',
          deliverables: item.deliverables ?? '',
          documentUrl: item.documentUrl ?? '',
          contactLogs: item.contactLogs ?? [],
          createdAt: now,
          updatedAt: now,
        } satisfies Sponsor;
      });
      const merged = [...created, ...existing];
      this.writeRaw(merged);
      return { sponsors: merged, added, updated };
    }

    const nextList = [...existing];
    const indexByCompany = new Map<string, number>();
    nextList.forEach((s, idx) => {
      indexByCompany.set(s.companyName.trim().toLowerCase(), idx);
    });

    for (const item of incoming) {
      const key = item.companyName.trim().toLowerCase();
      const existingIdx = indexByCompany.get(key);

      if (existingIdx !== undefined) {
        const current = nextList[existingIdx];
        nextList[existingIdx] = {
          ...current,
          companyName: item.companyName || current.companyName,
          contactPerson: item.contactPerson || current.contactPerson,
          email: item.email || current.email,
          phone: item.phone || current.phone,
          status: item.status || current.status,
          dateFirstContacted: item.dateFirstContacted || current.dateFirstContacted,
          dateLastContacted: item.dateLastContacted || current.dateLastContacted,
          nextFollowUpDate: item.nextFollowUpDate || current.nextFollowUpDate,
          amountRequested: item.amountRequested > 0 ? item.amountRequested : current.amountRequested,
          amountConfirmed: item.amountConfirmed > 0 ? item.amountConfirmed : current.amountConfirmed,
          eventPurpose: item.eventPurpose || current.eventPurpose,
          assignedToName: item.assignedToName || current.assignedToName,
          sponsorshipTier:
            item.sponsorshipTier && item.sponsorshipTier !== 'None'
              ? item.sponsorshipTier
              : current.sponsorshipTier,
          paymentStage:
            item.paymentStage && item.paymentStage !== 'Not applicable'
              ? item.paymentStage
              : current.paymentStage,
          deliverables: item.deliverables || current.deliverables,
          documentUrl: item.documentUrl || current.documentUrl,
          notes: item.notes || current.notes,
          updatedAt: now,
        };
        updated += 1;
      } else {
        const created: Sponsor = {
          ...item,
          id: generateId('sp'),
          additionalContacts: item.additionalContacts ?? [],
          sponsorshipTier: item.sponsorshipTier ?? 'None',
          paymentStage: item.paymentStage ?? 'Not applicable',
          deliverables: item.deliverables ?? '',
          documentUrl: item.documentUrl ?? '',
          contactLogs: item.contactLogs ?? [],
          createdAt: now,
          updatedAt: now,
        };
        nextList.unshift(created);
        nextList.forEach((s, idx) => indexByCompany.set(s.companyName.trim().toLowerCase(), idx));
        added += 1;
      }
    }

    this.writeRaw(nextList);
    return { sponsors: nextList, added, updated };
  }

  async anonymiseSponsor(id: string): Promise<Sponsor> {
    const sponsors = this.readRaw();
    const idx = sponsors.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new Error('Sponsor record not found.');
    }
    const now = new Date().toISOString();
    const current = sponsors[idx];
    const updated: Sponsor = {
      ...current,
      contactPerson: 'Anonymised Contact',
      email: '',
      phone: '',
      additionalContacts: [],
      notes: 'Personal contact details removed under POPIA retention policy.',
      anonymised: true,
      anonymisedAt: now,
      updatedAt: now,
    };
    const next = [...sponsors];
    next[idx] = updated;
    this.writeRaw(next);
    return updated;
  }

  async deleteSponsorsBulk(ids: string[]): Promise<void> {
    const target = new Set(ids);
    if (target.size === 0) return;
    const sponsors = this.readRaw();
    this.writeRaw(sponsors.filter((s) => !target.has(s.id)));
  }

  async clearAll(): Promise<void> {
    this.writeRaw([]);
  }

  async resetSampleData(): Promise<Sponsor[]> {
    const starter = createStarterSponsors();
    this.writeRaw(starter);
    return starter;
  }
}

export const sponsorRepository: SponsorRepository = new LocalStorageSponsorRepository();
