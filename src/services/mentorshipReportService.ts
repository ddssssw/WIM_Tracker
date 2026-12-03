import { AuthUser, isMentorshipEditorRole } from '../types/auth';
import { MentorshipPerson } from '../types/mentorship';
import {
  MentorshipBreakdownBucket,
  MentorshipImpactQuote,
  MentorshipImpactReportConfig,
  MentorshipImpactReportData,
} from '../types/report';
import { mentorshipRepository } from './mentorshipRepository';
import { privacyRepository } from './privacyRepository';

const CONFIG_STORAGE_KEY = 'wim_mentorship_impact_config_v1';

function buildDefaultConfig(cycle: string): MentorshipImpactReportConfig {
  return {
    cycle,
    executiveSummary: `During the ${cycle} academic cycle, Women in Mining (WIM) at the University of the Witwatersrand connected mining engineering, metallurgy, and geology students with alumni and industry mentors for structured career preparation, vacation work readiness, and supportive peer guidance.`,
    sponsorThankYou:
      'Thank you to every WIM corporate partner and alumna mentor whose sponsorship and time directly empower Wits School of Mining Engineering students to thrive academically and transition confidently into the mining industry.',
    updatedAt: '2026-03-15T09:00:00.000Z',
    updatedBy: 'WIM Mentorship Committee',
  };
}

function readConfigs(): Record<string, MentorshipImpactReportConfig> {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeConfigs(map: Record<string, MentorshipImpactReportConfig>): void {
  window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(map));
}

function hasAnonymisedReportsConsent(person: MentorshipPerson): boolean {
  if (person.anonymised) return false;
  const consentRecord = privacyRepository.getConsentByEmail(person.email);
  if (consentRecord) {
    return Boolean(consentRecord.anonymisedReportsConsent);
  }
  return person.anonymisedReportsConsent === true;
}

function normaliseYearLabel(person: MentorshipPerson): string {
  const raw = person.yearOfStudy?.trim();
  if (!raw) return 'Unspecified';
  if (person.role === 'mentor') {
    const head = raw.split('·')[0].trim();
    if (/alumni|alumna/i.test(head)) return 'Alumni Mentors';
    if (/industry/i.test(head)) return 'Industry Mentors';
    if (/postgrad|msc|phd/i.test(head)) return 'Postgraduate Mentors';
    return head;
  }
  return raw;
}

function groupWithThreshold(
  items: string[],
  minCount = 3
): { visible: MentorshipBreakdownBucket[]; hiddenGroupCount: number } {
  const counts = new Map<string, number>();
  for (const label of items) {
    const key = label.trim() || 'Unspecified';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const visible: MentorshipBreakdownBucket[] = [];
  let hiddenGroupCount = 0;

  counts.forEach((count, label) => {
    if (count >= minCount) {
      visible.push({ label, count });
    } else {
      hiddenGroupCount += 1;
    }
  });

  visible.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { visible, hiddenGroupCount };
}

class LocalMentorshipReportService {
  private listeners = new Set<() => void>();

  subscribe(onChange: () => void): () => void {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }

  getConfig(cycle: string): MentorshipImpactReportConfig {
    const map = readConfigs();
    return map[cycle] ?? buildDefaultConfig(cycle);
  }

  async saveConfig(
    actor: AuthUser,
    cycle: string,
    updates: { executiveSummary: string; sponsorThankYou: string }
  ): Promise<MentorshipImpactReportConfig> {
    if (!actor || !isMentorshipEditorRole(actor.role)) {
      throw new Error(
        'Access denied: only the Chairperson or Mentorship Lead can edit mentorship impact summaries.'
      );
    }
    const summary = updates.executiveSummary.trim();
    const thankYou = updates.sponsorThankYou.trim();
    if (!summary) {
      throw new Error('Executive summary cannot be empty.');
    }
    if (!thankYou) {
      throw new Error('Thank-you message to sponsors cannot be empty.');
    }

    const map = readConfigs();
    const next: MentorshipImpactReportConfig = {
      cycle,
      executiveSummary: summary,
      sponsorThankYou: thankYou,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    map[cycle] = next;
    writeConfigs(map);
    this.listeners.forEach((cb) => cb());
    return next;
  }

  buildReportData(cycle: string): MentorshipImpactReportData {
    const snapshot = mentorshipRepository.getAllSnapshot();
    const config = this.getConfig(cycle);

    const cyclePeople = snapshot.people.filter(
      (p) => p.cycle === cycle && p.status !== 'applied' && p.status !== 'withdrawn'
    );
    const optedInPeople = cyclePeople.filter((p) => hasAnonymisedReportsConsent(p));
    const optedInIds = new Set(optedInPeople.map((p) => p.id));
    const peopleById = new Map(optedInPeople.map((p) => [p.id, p]));

    const excludedByConsentCount = cyclePeople.length - optedInPeople.length;

    const totalMentors = optedInPeople.filter((p) => p.role === 'mentor').length;
    const totalMentees = optedInPeople.filter((p) => p.role === 'mentee').length;

    // Include pairings in cycle where at least one participant opted into anonymised reporting
    const cyclePairings = snapshot.pairings.filter(
      (pair) =>
        pair.cycle === cycle &&
        (optedInIds.has(pair.mentorId) || pair.menteeIds.some((id) => optedInIds.has(id)))
    );
    const cyclePairingIds = new Set(cyclePairings.map((p) => p.id));
    const cycleCheckIns = snapshot.checkIns.filter((ci) => cyclePairingIds.has(ci.pairingId));

    const pairingsMade = cyclePairings.length;
    const totalCheckIns = cycleCheckIns.length;
    const averageCheckInsPerPair =
      pairingsMade > 0 ? Math.round((totalCheckIns / pairingsMade) * 10) / 10 : 0;

    // Filter survey responses strictly by anonymisedReportsConsent opt-in
    const consentedSurveys = snapshot.surveys.filter(
      (s) => s.cycle === cycle && optedInIds.has(s.responderPersonId)
    );
    const surveyResponseCount = consentedSurveys.length;
    const avg = (vals: number[]) =>
      vals.length > 0
        ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
        : 0;

    const averageOverall = avg(consentedSurveys.map((s) => s.ratings.overallSatisfaction));
    const averageSupport = avg(consentedSurveys.map((s) => s.ratings.mentorSupport));
    const averageCommunication = avg(consentedSurveys.map((s) => s.ratings.communication));
    const averageGoalsProgress = avg(consentedSurveys.map((s) => s.ratings.goalsProgress));
    const combinedAverage =
      surveyResponseCount > 0
        ? Math.round(
            ((averageOverall + averageSupport + averageCommunication + averageGoalsProgress) / 4) *
              10
          ) / 10
        : 0;

    // Anonymised quotes ONLY from respondents who opted in to BOTH anonymised reports AND being quoted
    const anonymisedQuotes: MentorshipImpactQuote[] = consentedSurveys
      .filter((s) => s.consentToQuote && Boolean(s.quote?.trim()))
      .map((s) => {
        const responder = peopleById.get(s.responderPersonId);
        const rolePrefix = s.role === 'mentor' ? 'Mentor' : 'Mentee';
        const contextLabel =
          s.role === 'mentee'
            ? responder?.yearOfStudy || responder?.fieldDiscipline || 'Wits Student'
            : responder?.fieldDiscipline || 'Industry / Alumni';
        return {
          id: s.id,
          roleLabel: `${rolePrefix} · ${contextLabel}`,
          quote: (s.quote || '').trim(),
        };
      });

    // Breakdown by year of study and field (counts only, strictly hide groups < 3)
    const yearResult = groupWithThreshold(
      optedInPeople.map((p) => normaliseYearLabel(p)),
      3
    );
    const fieldResult = groupWithThreshold(
      optedInPeople.map((p) => p.fieldDiscipline || 'Unspecified'),
      3
    );

    return {
      cycle,
      totalMentors,
      totalMentees,
      optedInParticipantsCount: optedInPeople.length,
      excludedByConsentCount,
      pairingsMade,
      totalCheckIns,
      averageCheckInsPerPair,
      surveyResponseCount,
      surveyAverages: {
        overallSatisfaction: averageOverall,
        mentorSupport: averageSupport,
        communication: averageCommunication,
        goalsProgress: averageGoalsProgress,
        combinedAverage,
      },
      anonymisedQuotes,
      yearBreakdown: yearResult.visible,
      hiddenYearGroupCount: yearResult.hiddenGroupCount,
      fieldBreakdown: fieldResult.visible,
      hiddenFieldGroupCount: fieldResult.hiddenGroupCount,
      config,
    };
  }
}

export const mentorshipReportService = new LocalMentorshipReportService();
