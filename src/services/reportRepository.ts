import { AuthUser, isParticipantRole } from '../types/auth';
import {
  AnonymisedProgrammeStats,
  DeliverableCheckItem,
  ReportStatus,
  SponsorImpactReport,
  SponsorReportUpdateInput,
} from '../types/report';
import { Sponsor } from '../types/sponsor';
import { generateId } from '../utils/formatters';
import { getPermissionsForUser } from '../utils/permissions';
import { mentorshipRepository } from './mentorshipRepository';

const STORAGE_KEY = 'wim_sponsor_reports_v1';

export function parseDeliverablesToChecklist(deliverablesText: string): DeliverableCheckItem[] {
  const parts = deliverablesText
    .split(/[\n,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [
      { id: generateId('del'), label: 'Sponsor acknowledgement at event', delivered: false },
      { id: generateId('del'), label: 'Post-event impact summary shared', delivered: false },
    ];
  }

  return parts.map((label, index) => ({
    id: `del_${index + 1}_${label.slice(0, 8).toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    label,
    delivered: false,
  }));
}

export function buildDefaultThankYouMessage(sponsorName: string): string {
  return `On behalf of Women in Mining (WIM) at the University of the Witwatersrand School of Mining Engineering, thank you sincerely to ${sponsorName} for investing in our students’ academic growth, industry exposure, and leadership pipeline. Your partnership directly empowers future women leaders across South African mining.`;
}

export function buildDefaultImpactStatement(sponsor: Sponsor): string {
  const amt = sponsor.amountConfirmed || sponsor.amountRequested || 0;
  const event = sponsor.eventPurpose || 'WIM student empowerment initiatives';
  return `Through ${sponsor.companyName}'s ${sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None' ? `${sponsor.sponsorshipTier} ` : ''}support of R ${amt.toLocaleString('en-US')}, WIM at Wits delivered ${event} for mining engineering students, strengthening industry mentorship and career readiness.`;
}

function buildSeedReports(sponsors: Sponsor[]): SponsorImpactReport[] {
  const exxaro = sponsors.find((s) => s.companyName.toLowerCase().includes('exxaro'));
  if (!exxaro) return [];
  const now = new Date().toISOString();
  const checklist = parseDeliverablesToChecklist(exxaro.deliverables ?? '').map((item, idx) => ({
    ...item,
    delivered: idx < 2,
  }));

  return [
    {
      id: 'rep_sample_exxaro',
      sponsorId: exxaro.id,
      sponsorName: exxaro.companyName,
      cycle: '2026/27',
      status: 'Draft',
      sponsorshipTier: exxaro.sponsorshipTier || 'Gold',
      amountContributed: exxaro.amountConfirmed || exxaro.amountRequested || 60000,
      eventsSupported: exxaro.eventPurpose || 'Annual WIM Gala & Networking Dinner',
      deliverablesChecklist: checklist,
      impactStatement:
        "Exxaro Resources' Gold sponsorship funded a full 10-seat student-industry leadership table and enabled 120+ Wits mining students to connect directly with senior engineers and CSI leaders at the Annual WIM Gala.",
      thankYouMessage: buildDefaultThankYouMessage(exxaro.companyName),
      includeProgrammeStats: true,
      includePhotos: false,
      photos: [],
      lastEditedByUid: 'uid_chair_default',
      lastEditedByName: 'WIM Chairperson',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

class LocalStorageReportRepository {
  private listeners = new Set<() => void>();

  private readRaw(sponsorsForSeed: Sponsor[] = []): SponsorImpactReport[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (sponsorsForSeed.length === 0) return [];
        const seeded = buildSeedReports(sponsorsForSeed);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SponsorImpactReport[]) : [];
    } catch {
      return [];
    }
  }

  private writeRaw(reports: SponsorImpactReport[]): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    this.listeners.forEach((cb) => cb());
  }

  subscribeReports(
    actor: AuthUser,
    sponsors: Sponsor[],
    onChange: (reports: SponsorImpactReport[]) => void
  ): () => void {
    const perms = getPermissionsForUser(actor);
    if (!perms.canViewSponsorReports || isParticipantRole(actor.role)) {
      onChange([]);
      return () => {};
    }
    if (!window.localStorage.getItem(STORAGE_KEY) && sponsors.length > 0) {
      this.readRaw(sponsors);
    }

    const emit = () => {
      onChange(this.readRaw(sponsors));
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  getAllSnapshot(sponsors: Sponsor[] = []): SponsorImpactReport[] {
    return this.readRaw(sponsors);
  }

  createDraftFromSponsor(sponsor: Sponsor, cycle: string): SponsorImpactReport {
    const now = new Date().toISOString();
    return {
      id: generateId('rep'),
      sponsorId: sponsor.id,
      sponsorName: sponsor.companyName,
      cycle,
      status: 'Not started',
      sponsorshipTier: sponsor.sponsorshipTier && sponsor.sponsorshipTier !== 'None'
        ? sponsor.sponsorshipTier
        : 'Custom',
      amountContributed: sponsor.amountConfirmed || sponsor.amountRequested || 0,
      eventsSupported: sponsor.eventPurpose || 'General Society Support',
      deliverablesChecklist: parseDeliverablesToChecklist(sponsor.deliverables ?? ''),
      impactStatement: buildDefaultImpactStatement(sponsor),
      thankYouMessage: buildDefaultThankYouMessage(sponsor.companyName),
      includeProgrammeStats: true,
      includePhotos: false,
      photos: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  getOrDraftForSponsor(sponsor: Sponsor, cycle: string): SponsorImpactReport {
    const existing = this.readRaw().find(
      (r) => r.sponsorId === sponsor.id && r.cycle === cycle
    );
    if (existing) return existing;
    return this.createDraftFromSponsor(sponsor, cycle);
  }

  async saveReport(
    actor: AuthUser,
    sponsor: Sponsor,
    cycle: string,
    updates: SponsorReportUpdateInput
  ): Promise<SponsorImpactReport> {
    const perms = getPermissionsForUser(actor);
    if (!perms.canManageSponsorReports) {
      throw new Error('Only the Chairperson or Sponsorship Officer can edit sponsor reports.');
    }

    const list = this.readRaw();
    const idx = list.findIndex((r) => r.sponsorId === sponsor.id && r.cycle === cycle);
    const now = new Date().toISOString();
    const base = idx >= 0 ? list[idx] : this.createDraftFromSponsor(sponsor, cycle);

    const nextStatus: ReportStatus =
      updates.status ?? (base.status === 'Not started' ? 'Draft' : base.status);

    const saved: SponsorImpactReport = {
      ...base,
      ...updates,
      sponsorId: sponsor.id,
      sponsorName: sponsor.companyName,
      cycle,
      attachedMentorshipCycle:
        updates.attachedMentorshipCycle !== undefined
          ? updates.attachedMentorshipCycle || undefined
          : base.attachedMentorshipCycle,
      status: nextStatus,
      sentAt:
        nextStatus === 'Sent'
          ? base.sentAt ?? now
          : updates.status !== undefined
            ? undefined
            : base.sentAt,
      lastEditedByUid: actor.uid,
      lastEditedByName: actor.displayName,
      updatedAt: now,
    };

    const nextList = [...list];
    if (idx >= 0) {
      nextList[idx] = saved;
    } else {
      nextList.unshift(saved);
    }
    this.writeRaw(nextList);
    return saved;
  }

  getAnonymisedProgrammeStats(
    sponsors: Sponsor[],
    eventTargets: Record<string, number>,
    cycle?: string
  ): AnonymisedProgrammeStats {
    const snap = mentorshipRepository.getAllSnapshot();
    const activeCycle = cycle || snap.settings.activeCycle;
    const peopleInCycle = snap.people.filter((p) => p.cycle === activeCycle);
    const pairingsInCycle = snap.pairings.filter(
      (p) => p.cycle === activeCycle && p.status === 'active'
    );

    const eventNames = new Set<string>();
    sponsors.forEach((s) => {
      if (s.eventPurpose.trim()) eventNames.add(s.eventPurpose.trim());
    });
    Object.keys(eventTargets).forEach((name) => {
      if (name.trim()) eventNames.add(name.trim());
    });

    // Strict anonymised counts only — no personal details ever included
    return {
      totalMentors: peopleInCycle.filter((p) => p.role === 'mentor').length,
      totalMentees: peopleInCycle.filter((p) => p.role === 'mentee').length,
      activePairings: pairingsInCycle.length,
      eventsHeld: eventNames.size,
    };
  }

  getReportsOutstandingCount(sponsors: Sponsor[], cycle: string): number {
    const reports = this.readRaw(sponsors);
    const bySponsor = new Map(
      reports.filter((r) => r.cycle === cycle).map((r) => [r.sponsorId, r.status])
    );
    return sponsors
      .filter((s) => s.status === 'Confirmed' && !s.anonymised)
      .filter((s) => {
        const status = bySponsor.get(s.id) ?? 'Not started';
        return status !== 'Sent';
      }).length;
  }
}

export const reportRepository = new LocalStorageReportRepository();
