import { AuthUser, isMentorshipEditorRole, isParticipantRole } from '../types/auth';
import {
  ApplicationReviewerChecklist,
  ApplicationStatusHistoryEntry,
  CheckInChannel,
  DEFAULT_MENTORSHIP_CYCLES,
  MentorshipApplication,
  MentorshipApplicationStatus,
  MentorshipCheckIn,
  MentorshipCheckInInput,
  MentorshipCodeOfConduct,
  MentorshipEligibilitySettings,
  MentorshipPairing,
  MentorshipPairingInput,
  MentorshipPerson,
  MentorshipPersonInput,
  MentorshipSettings,
  MentorshipSurveyRatings,
  MentorshipSurveyResponse,
  MentorshipSurveySummary,
  OwnProfileUpdateInput,
  PairingOutcome,
  PublicApplicationReceipt,
  PublicApplicationSubmitInput,
  ReMatchReason,
  ReMatchRequest,
  ScopedPortalData,
  ScopedPortalPartner,
} from '../types/mentorship';
import { generateId, getTodayIsoDate, isValidHttpUrl, shiftIsoDate } from '../utils/formatters';
import { isPersonApprovedForPairing } from '../utils/mentorship';

export interface MentorshipRepository {
  subscribePeople(onChange: (people: MentorshipPerson[]) => void): () => void;
  subscribePairings(onChange: (pairings: MentorshipPairing[]) => void): () => void;
  subscribeCheckIns(onChange: (checkIns: MentorshipCheckIn[]) => void): () => void;
  subscribeSettings(onChange: (settings: MentorshipSettings) => void): () => void;
  subscribeApplications(
    actor: AuthUser,
    onChange: (applications: MentorshipApplication[]) => void
  ): () => void;

  // Public create-only endpoints (mirrored for unauthenticated Firestore rules)
  getPublicApplicationConfig(): {
    activeCycle: string;
    eligibility: MentorshipEligibilitySettings;
    codeOfConduct: MentorshipCodeOfConduct;
  };
  checkApplicationEmailExists(email: string, cycle?: string): boolean;
  submitPublicApplication(
    input: PublicApplicationSubmitInput
  ): Promise<PublicApplicationReceipt>;

  // Reviewer & committee endpoints
  updateApplicationReview(
    actor: AuthUser,
    applicationId: string,
    updates: {
      checklist?: ApplicationReviewerChecklist;
      reviewerNotes?: string;
      status?: MentorshipApplicationStatus;
      statusNote?: string;
    }
  ): Promise<MentorshipApplication>;

  createPerson(input: MentorshipPersonInput): Promise<MentorshipPerson>;
  updatePerson(id: string, updates: Partial<MentorshipPersonInput>): Promise<MentorshipPerson>;
  deletePerson(id: string): Promise<void>;

  createPairing(input: MentorshipPairingInput): Promise<MentorshipPairing>;
  updatePairing(id: string, updates: Partial<MentorshipPairingInput>): Promise<MentorshipPairing>;
  deletePairing(id: string): Promise<void>;

  createCheckIn(input: MentorshipCheckInInput): Promise<MentorshipCheckIn>;
  updateCheckIn(id: string, updates: Partial<MentorshipCheckInInput>): Promise<MentorshipCheckIn>;
  deleteCheckIn(id: string): Promise<void>;

  updateSettings(updates: Partial<MentorshipSettings>): Promise<MentorshipSettings>;
  addCycle(cycleName: string): Promise<MentorshipSettings>;

  bulkImportPeople(
    records: MentorshipPersonInput[],
    mode: 'add' | 'merge'
  ): Promise<{ added: number; updated: number }>;

  bulkImportPairings(
    records: MentorshipPairingInput[],
    mode: 'add' | 'merge'
  ): Promise<{ added: number; updated: number }>;

  // POPIA anonymisation, retention & data export helpers
  getAllSnapshot(): {
    people: MentorshipPerson[];
    applications: MentorshipApplication[];
    pairings: MentorshipPairing[];
    checkIns: MentorshipCheckIn[];
    reMatchRequests: ReMatchRequest[];
    surveys: MentorshipSurveyResponse[];
    settings: MentorshipSettings;
  };
  anonymisePersonData(personId: string): Promise<MentorshipPerson>;
  anonymiseApplicationData(applicationId: string): Promise<MentorshipApplication>;
  deleteApplicationRecord(applicationId: string): Promise<void>;
  anonymisePairingAndCheckIns(pairingId: string): Promise<void>;
  deletePairingAndCheckIns(pairingId: string): Promise<void>;

  resetSampleData(): Promise<void>;

  // Re-match requests (queue restricted to Chairperson & Mentorship Lead)
  subscribeReMatchRequests(
    actor: AuthUser,
    onChange: (requests: ReMatchRequest[]) => void
  ): () => void;
  submitReMatchRequest(
    actor: AuthUser,
    input: {
      pairingId: string;
      reason: ReMatchReason;
      privateNote?: string;
    }
  ): Promise<ReMatchRequest>;
  handleReMatchAction(
    actor: AuthUser,
    requestId: string,
    action: {
      kind: 'pause' | 'end' | 'resolve_with_replacement';
      outcome?: PairingOutcome;
      replacementPairingId?: string;
    }
  ): Promise<ReMatchRequest>;

  // Cycle surveys (ratings summary safe for committee; raw responses restricted to Chair/Mentorship Lead)
  subscribeAllSurveys(
    actor: AuthUser,
    onChange: (surveys: MentorshipSurveyResponse[]) => void
  ): () => void;
  getSurveySummary(cycle: string): MentorshipSurveySummary;
  submitOwnSurvey(
    actor: AuthUser,
    input: {
      ratings: MentorshipSurveyRatings;
      quote?: string;
      consentToQuote: boolean;
    }
  ): Promise<MentorshipSurveyResponse>;

  // Strictly scoped self-service methods for Mentor / Mentee roles
  getScopedPortalData(actor: AuthUser): ScopedPortalData;
  subscribeScopedPortalData(
    actor: AuthUser,
    onChange: (data: ScopedPortalData) => void
  ): () => void;
  createScopedCheckIn(
    actor: AuthUser,
    input: {
      date: string;
      channel: CheckInChannel;
      rating: 1 | 2 | 3 | 4 | 5;
      note: string;
      issueFlagged: boolean;
      nextCheckInDate: string;
    }
  ): Promise<MentorshipCheckIn>;
  updateOwnProfile(
    actor: AuthUser,
    updates: OwnProfileUpdateInput
  ): Promise<MentorshipPerson>;
}

const STORAGE_KEYS = {
  PEOPLE: 'wim_mentorship_people_v1',
  APPLICATIONS: 'wim_mentorship_applications_v1',
  PAIRINGS: 'wim_mentorship_pairings_v1',
  CHECKINS: 'wim_mentorship_checkins_v1',
  REMATCH_REQUESTS: 'wim_mentorship_rematch_requests_v1',
  SURVEYS: 'wim_mentorship_surveys_v1',
  SETTINGS: 'wim_mentorship_settings_v1',
};

export const DEFAULT_CODE_OF_CONDUCT_TEXT = [
  'WOMEN IN MINING (WIM) AT WITS — MENTORSHIP CODE OF CONDUCT (DRAFT)',
  '',
  '1. Confidentiality & Trust',
  'Respect the privacy of conversations shared during mentoring sessions. Personal, academic, or workplace reflections must not be shared outside the pairing or the WIM Mentorship Committee without explicit consent, except where safety or wellbeing concerns require escalation.',
  '',
  '2. Professional Boundaries',
  'Keep the relationship strictly academic, career-focused, and supportive. Mentors and mentees must maintain clear boundaries, respect each other’s time and schedules, and avoid any financial requests, romantic advances, or inappropriate pressure.',
  '',
  '3. Respectful Communication',
  'Communicate courteously, respond within reasonable timeframes, and honour scheduled check-ins. Give fair notice if a session needs to be rescheduled.',
  '',
  '4. Meeting Settings & Safety',
  'Where possible, hold in-person meetings in public campus venues (libraries, cafeterias, faculty study spaces) or in group/virtual settings during reasonable hours.',
  '',
  '5. Reporting Concerns',
  'If anything feels uncomfortable, unsafe, or misaligned, flag it immediately via the "I need help from the committee" toggle in the Check-in Portal or email the WIM Mentorship Lead or Chairperson directly.',
].join('\n');

const DEFAULT_ELIGIBILITY: MentorshipEligibilitySettings = {
  minStudentMentorYear: 3,
  minIndustryMentorYearsExperience: 2,
  minCheckInsPerTerm: 2,
};

const DEFAULT_CODE_OF_CONDUCT: MentorshipCodeOfConduct = {
  version: 'v1.0 (2026/27)',
  text: DEFAULT_CODE_OF_CONDUCT_TEXT,
  updatedAt: '2026-02-01T09:00:00.000Z',
  updatedBy: 'WIM Chairperson (Sample)',
};

const DEFAULT_SETTINGS: MentorshipSettings = {
  cycles: [...DEFAULT_MENTORSHIP_CYCLES],
  archivedCycles: ['2024/25'],
  activeCycle: DEFAULT_MENTORSHIP_CYCLES[0],
  maxMenteesPerMentor: 2,
  overdueDaysThreshold: 30,
  eligibility: { ...DEFAULT_ELIGIBILITY },
  codeOfConduct: { ...DEFAULT_CODE_OF_CONDUCT },
};

function buildSeedData(): {
  people: MentorshipPerson[];
  applications: MentorshipApplication[];
  pairings: MentorshipPairing[];
  checkIns: MentorshipCheckIn[];
  reMatchRequests: ReMatchRequest[];
  surveys: MentorshipSurveyResponse[];
  settings: MentorshipSettings;
} {
  const today = getTodayIsoDate();
  const stamp = new Date().toISOString();
  const isoDaysAgo = (days: number) => `${shiftIsoDate(today, -days)}T10:15:00.000Z`;

  // Clearly fake sample data for demonstration purposes (@example.invalid, +27 00 numbers)
  const people: MentorshipPerson[] = [
    {
      id: 'mper_sample_mentor_1',
      fullName: 'Nomsa Dlamini (Sample)',
      role: 'mentor',
      email: 'nomsa.dlamini.sample@example.invalid',
      phone: '+27 00 000 0101',
      yearOfStudy: 'Industry Alumna · 6 yrs exp',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Mine planning', 'Leadership', 'Rock mechanics'],
      availability: 'Weekday evenings',
      goals: 'Support final-year Wits mining students with vacation work readiness.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Wits Mining alumna based in Johannesburg.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentor_2',
      fullName: 'Taryn van Wyk (Sample)',
      role: 'mentor',
      email: 'taryn.vanwyk.sample@example.invalid',
      phone: '+27 00 000 0102',
      yearOfStudy: 'Industry Professional · 8 yrs exp',
      fieldDiscipline: 'Metallurgy',
      interests: ['Tailings management', 'ESG & sustainability', 'Hydrometallurgy'],
      availability: 'Bi-weekly mornings',
      goals: 'Guide undergraduate women into plant operations and sustainability.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Available for virtual and campus coffee check-ins.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentor_3',
      fullName: 'Kgomotso Mokoena (Sample)',
      role: 'mentor',
      email: 'kgomotso.mokoena.sample@example.invalid',
      phone: '+27 00 000 0103',
      yearOfStudy: 'Postgrad / MSc Mentor',
      fieldDiscipline: 'Geology',
      interests: ['Exploration geology', 'GIS mapping', 'Research'],
      availability: 'Fridays 13:00–16:00',
      goals: 'Help 2nd and 3rd year geoscience students prepare field portfolios.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Currently paired with one mentee.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentor_4',
      fullName: 'Zanele Ndlovu (Sample)',
      role: 'mentor',
      email: 'zanele.ndlovu.sample@example.invalid',
      phone: '+27 00 000 0104',
      yearOfStudy: 'Industry Alumna · 4 yrs exp',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Health & safety', 'Ventilation', 'Tailings management'],
      availability: 'Weekday evenings',
      goals: 'Mentor junior students transitioning from 1st to 2nd year.',
      status: 'unmatched',
      approvalStatus: 'Approved',
      applicationId: 'mapp_sample_approved_mentor',
      mentorType: 'alumni',
      linkedInUrl: 'https://linkedin.example.invalid/in/zanele-ndlovu-sample',
      yearsOfExperience: 4,
      cycle: '2026/27',
      notes: 'Sample record: Approved unmatched mentor ready for pairing.',
      anonymisedReportsConsent: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_1',
      fullName: 'Ayanda Sithole (Sample)',
      role: 'mentee',
      email: 'ayanda.sithole.sample@example.invalid',
      phone: '+27 00 000 0201',
      yearOfStudy: '3rd Year',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Mine planning', 'Rock mechanics'],
      availability: 'Weekday evenings',
      goals: 'Secure a summer vac work placement and improve mine design skills.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Paired with Nomsa Dlamini.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_2',
      fullName: 'Lebohang Molefe (Sample)',
      role: 'mentee',
      email: 'lebohang.molefe.sample@example.invalid',
      phone: '+27 00 000 0202',
      yearOfStudy: '2nd Year',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Leadership', 'Mine planning'],
      availability: 'Weekday evenings',
      goals: 'Build confidence presenting technical work and network in industry.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Second mentee under Nomsa (mentor at cap of 2).',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_3',
      fullName: 'Precious Baloyi (Sample)',
      role: 'mentee',
      email: 'precious.baloyi.sample@example.invalid',
      phone: '+27 00 000 0203',
      yearOfStudy: '4th Year',
      fieldDiscipline: 'Metallurgy',
      interests: ['Tailings management', 'ESG & sustainability'],
      availability: 'Bi-weekly mornings',
      goals: 'Explore graduate programmes in sustainable mineral processing.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Flagged follow-up support needed for bursary interviews.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_4',
      fullName: 'Mpho Khumalo (Sample)',
      role: 'mentee',
      email: 'mpho.khumalo.sample@example.invalid',
      phone: '+27 00 000 0204',
      yearOfStudy: '3rd Year',
      fieldDiscipline: 'Geology',
      interests: ['Exploration geology', 'GIS mapping'],
      availability: 'Fridays 13:00–16:00',
      goals: 'Prepare field mapping CV ahead of winter break.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Overdue check-in demo pairing.',
      anonymisedReportsConsent: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_5',
      fullName: 'Buhle Ngcobo (Sample)',
      role: 'mentee',
      email: 'buhle.ngcobo.sample@example.invalid',
      phone: '+27 00 000 0205',
      yearOfStudy: '2nd Year',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Health & safety', 'Ventilation', 'Tailings management'],
      availability: 'Weekday evenings',
      goals: 'Learn about underground ventilation engineering career paths.',
      status: 'unmatched',
      approvalStatus: 'Approved',
      cycle: '2026/27',
      notes: 'Sample record: Approved unmatched mentee awaiting mentor assignment.',
      anonymisedReportsConsent: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_mentee_6',
      fullName: 'Chantel Petersen (Sample)',
      role: 'mentee',
      email: 'chantel.petersen.sample@example.invalid',
      phone: '+27 00 000 0206',
      yearOfStudy: '1st Year',
      fieldDiscipline: 'Geology',
      interests: ['GIS mapping', 'Exploration geology'],
      availability: 'Fridays 13:00–16:00',
      goals: 'Find study guidance and field trip preparation advice.',
      status: 'applied',
      approvalStatus: 'Applied',
      applicationId: 'mapp_sample_applied_mentee',
      studentNumber: '2689012',
      cycle: '2026/27',
      notes: 'Sample record: Submitted via public mentorship application form.',
      createdAt: isoDaysAgo(10),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: 'mper_sample_mentor_under_review',
      fullName: 'Naledi Mabuza (Sample)',
      role: 'mentor',
      email: 'naledi.mabuza.sample@example.invalid',
      phone: '+27 00 000 0105',
      yearOfStudy: 'Industry Professional · 5 yrs exp',
      fieldDiscipline: 'Metallurgy',
      interests: ['CVs', 'career paths', 'vac work'],
      availability: 'Tuesdays 18:00–19:30',
      goals: 'Coach undergraduate women on metallurgist graduate interviews and CV polish.',
      status: 'applied',
      approvalStatus: 'Under review',
      applicationId: 'mapp_sample_under_review_mentor',
      mentorType: 'industry professional',
      linkedInUrl: 'https://linkedin.example.invalid/in/naledi-mabuza-sample',
      yearsOfExperience: 5,
      cycle: '2026/27',
      notes: 'Sample record: Under committee review (submitted 8 days ago).',
      createdAt: isoDaysAgo(8),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'mper_sample_mentor_interview',
      fullName: 'Sipho Nkambule (Sample)',
      role: 'mentor',
      email: 'sipho.nkambule.sample@example.invalid',
      phone: '+27 00 000 0106',
      yearOfStudy: 'Alumni · 3 yrs exp',
      fieldDiscipline: 'Mining Engineering',
      interests: ['vac work', 'career paths'],
      availability: 'Saturday mornings',
      goals: 'Help final-year students prepare for underground shift exposure.',
      status: 'applied',
      approvalStatus: 'Interview needed',
      applicationId: 'mapp_sample_interview_mentor',
      mentorType: 'alumni',
      linkedInUrl: 'https://linkedin.example.invalid/in/sipho-nkambule-sample',
      yearsOfExperience: 3,
      cycle: '2026/27',
      notes: 'Sample record: Intro call scheduled with Mentorship Lead.',
      createdAt: isoDaysAgo(4),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'mper_sample_mentee_waitlisted',
      fullName: 'Anesu Chikwanda (Sample)',
      role: 'mentee',
      email: 'anesu.chikwanda.sample@example.invalid',
      phone: '+27 00 000 0207',
      yearOfStudy: '1st Year',
      fieldDiscipline: 'Chemical Engineering',
      interests: ['Mineral processing', 'Study habits'],
      availability: 'Afternoons',
      goals: 'Build strong first-year engineering fundamentals.',
      status: 'applied',
      approvalStatus: 'Waitlisted',
      applicationId: 'mapp_sample_waitlisted_mentee',
      studentNumber: '2744108',
      cycle: '2026/27',
      notes: 'Sample record: Waitlisted pending additional Chemical Engineering mentors.',
      createdAt: isoDaysAgo(14),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'mper_sample_mentor_rejected',
      fullName: 'Devon Naidoo (Sample)',
      role: 'mentor',
      email: 'devon.naidoo.sample@example.invalid',
      phone: '+27 00 000 0107',
      yearOfStudy: 'Senior Student · 2nd Year',
      fieldDiscipline: 'Mining Engineering',
      interests: ['academics'],
      availability: 'Flexible',
      goals: 'Interested in peer mentoring.',
      status: 'withdrawn',
      approvalStatus: 'Rejected',
      applicationId: 'mapp_sample_rejected_mentor',
      mentorType: 'senior student',
      yearsOfExperience: 0,
      cycle: '2026/27',
      notes: 'Sample record: Below minimum 3rd-year student mentor requirement.',
      createdAt: isoDaysAgo(12),
      updatedAt: isoDaysAgo(5),
    },
    // Previous cycle (2025/26) clearly fake historical sample records
    {
      id: 'mper_sample_prev_mentor',
      fullName: 'Rethabile Maseko (Sample)',
      role: 'mentor',
      email: 'rethabile.maseko.sample@example.invalid',
      phone: '+27 00 000 0301',
      yearOfStudy: 'Industry Alumna',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Leadership', 'Mine planning'],
      availability: 'Monthly check-ins',
      goals: 'Completed 2025/26 cohort mentorship.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2025/26',
      notes: 'Sample 2025/26 cycle mentor.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mper_sample_prev_mentee',
      fullName: 'Lindiwe Nkosi (Sample)',
      role: 'mentee',
      email: 'lindiwe.nkosi.sample@example.invalid',
      phone: '+27 00 000 0302',
      yearOfStudy: '4th Year (2025)',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Mine planning', 'Leadership'],
      availability: 'Monthly check-ins',
      goals: 'Graduate programme applications.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2025/26',
      notes: 'Sample 2025/26 cycle mentee.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    // Archived cycle (2024/25) clearly fake historical sample records for retention review
    {
      id: 'mper_sample_2024_mentor',
      fullName: 'Palesa Motsoeneng (Sample)',
      role: 'mentor',
      email: 'palesa.motsoeneng.sample@example.invalid',
      phone: '+27 00 000 0401',
      yearOfStudy: 'Industry Alumna',
      fieldDiscipline: 'Geology',
      interests: ['Exploration geology'],
      availability: 'Completed',
      goals: 'Archived 2024/25 cycle mentor.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2024/25',
      notes: 'Archived cycle sample record.',
      createdAt: isoDaysAgo(820),
      updatedAt: isoDaysAgo(760),
    },
    {
      id: 'mper_sample_2024_mentee',
      fullName: 'Thabo Mdluli (Sample)',
      role: 'mentee',
      email: 'thabo.mdluli.sample@example.invalid',
      phone: '+27 00 000 0402',
      yearOfStudy: '3rd Year (2024)',
      fieldDiscipline: 'Geology',
      interests: ['Exploration geology'],
      availability: 'Completed',
      goals: 'Archived 2024/25 cycle mentee.',
      status: 'active',
      approvalStatus: 'Approved',
      cycle: '2024/25',
      notes: 'Archived cycle sample record.',
      createdAt: isoDaysAgo(820),
      updatedAt: isoDaysAgo(760),
    },
  ];

  const applications: MentorshipApplication[] = [
    {
      id: 'mapp_sample_applied_mentee',
      personId: 'mper_sample_mentee_6',
      role: 'mentee',
      cycle: '2026/27',
      status: 'Applied',
      fullName: 'Chantel Petersen (Sample)',
      email: 'chantel.petersen.sample@example.invalid',
      phone: '+27 00 000 0206',
      availability: 'Fridays 13:00–16:00',
      studentNumber: '2689012',
      yearOfStudy: '1st Year',
      fieldDiscipline: 'Geology',
      interests: ['GIS mapping', 'Exploration geology'],
      goals: 'Find study guidance and field trip preparation advice.',
      preferredContactMethod: 'WhatsApp',
      comfortableAnyGender: true,
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(10),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(10),
      checklist: {
        confirmedWitsStudent: false,
        answersComplete: false,
        codeOfConductAccepted: true,
      },
      reviewerNotes: '',
      statusHistory: [
        {
          id: 'hist_sample_1',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(10),
          note: 'Submitted via public mentorship application form.',
        },
      ],
      submittedAt: isoDaysAgo(10),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: 'mapp_sample_under_review_mentor',
      personId: 'mper_sample_mentor_under_review',
      role: 'mentor',
      cycle: '2026/27',
      status: 'Under review',
      fullName: 'Naledi Mabuza (Sample)',
      email: 'naledi.mabuza.sample@example.invalid',
      phone: '+27 00 000 0105',
      availability: 'Tuesdays 18:00–19:30',
      fieldDiscipline: 'Metallurgy',
      interests: ['CVs', 'career paths', 'vac work'],
      mentorType: 'industry professional',
      currentYearOrEmployerTitle: 'Anglo American Platinum · Senior Metallurgist',
      linkedInUrl: 'https://linkedin.example.invalid/in/naledi-mabuza-sample',
      yearsOfExperience: 5,
      helpAreas: ['vac work', 'CVs', 'career paths'],
      whyMentor:
        'I benefitted hugely from mentors when transitioning from Wits to plant operations and want to pay it forward.',
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(8),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(8),
      checklist: {
        eligibilityCriteriaMet: true,
        linkedInOrReferenceChecked: true,
        introCallDone: false,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'LinkedIn verified; needs 15-min intro call before approval.',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(2),
      statusHistory: [
        {
          id: 'hist_sample_2a',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(8),
        },
        {
          id: 'hist_sample_2b',
          fromStatus: 'Applied',
          toStatus: 'Under review',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(2),
          note: 'Verified experience & LinkedIn profile.',
        },
      ],
      submittedAt: isoDaysAgo(8),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'mapp_sample_interview_mentor',
      personId: 'mper_sample_mentor_interview',
      role: 'mentor',
      cycle: '2026/27',
      status: 'Interview needed',
      fullName: 'Sipho Nkambule (Sample)',
      email: 'sipho.nkambule.sample@example.invalid',
      phone: '+27 00 000 0106',
      availability: 'Saturday mornings',
      fieldDiscipline: 'Mining Engineering',
      interests: ['vac work', 'career paths'],
      mentorType: 'alumni',
      currentYearOrEmployerTitle: 'Gold Fields · Junior Mining Engineer',
      linkedInUrl: 'https://linkedin.example.invalid/in/sipho-nkambule-sample',
      yearsOfExperience: 3,
      helpAreas: ['vac work', 'career paths'],
      whyMentor:
        'Keen to guide 2nd and 3rd years through mine site vacation work applications.',
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(4),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(4),
      checklist: {
        eligibilityCriteriaMet: true,
        linkedInOrReferenceChecked: true,
        introCallDone: false,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'Scheduled quick Teams intro call for Friday.',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(1),
      statusHistory: [
        {
          id: 'hist_sample_3a',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(4),
        },
        {
          id: 'hist_sample_3b',
          fromStatus: 'Applied',
          toStatus: 'Interview needed',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(1),
          note: 'Awaiting alumni intro call.',
        },
      ],
      submittedAt: isoDaysAgo(4),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'mapp_sample_approved_mentor',
      personId: 'mper_sample_mentor_4',
      role: 'mentor',
      cycle: '2026/27',
      status: 'Approved',
      fullName: 'Zanele Ndlovu (Sample)',
      email: 'zanele.ndlovu.sample@example.invalid',
      phone: '+27 00 000 0104',
      availability: 'Weekday evenings',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Health & safety', 'Ventilation', 'Tailings management'],
      mentorType: 'alumni',
      currentYearOrEmployerTitle: 'Sibanye-Stillwater · Ventilation Officer',
      linkedInUrl: 'https://linkedin.example.invalid/in/zanele-ndlovu-sample',
      yearsOfExperience: 4,
      helpAreas: ['academics', 'vac work', 'career paths'],
      whyMentor:
        'Passionate about supporting young women staying confident through second-year mining coursework.',
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(16),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(16),
      checklist: {
        eligibilityCriteriaMet: true,
        linkedInOrReferenceChecked: true,
        introCallDone: true,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'Strong alignment with junior mining mentees. Approved for pairing.',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(6),
      statusHistory: [
        {
          id: 'hist_sample_4a',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(16),
        },
        {
          id: 'hist_sample_4b',
          fromStatus: 'Applied',
          toStatus: 'Approved',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(6),
          note: 'Completed alumni intro call; approved.',
        },
      ],
      submittedAt: isoDaysAgo(16),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: 'mapp_sample_waitlisted_mentee',
      personId: 'mper_sample_mentee_waitlisted',
      role: 'mentee',
      cycle: '2026/27',
      status: 'Waitlisted',
      fullName: 'Anesu Chikwanda (Sample)',
      email: 'anesu.chikwanda.sample@example.invalid',
      phone: '+27 00 000 0207',
      availability: 'Afternoons',
      studentNumber: '2744108',
      yearOfStudy: '1st Year',
      fieldDiscipline: 'Chemical Engineering',
      interests: ['Mineral processing', 'Study habits'],
      goals: 'Build strong first-year engineering fundamentals.',
      preferredContactMethod: 'Email',
      comfortableAnyGender: false,
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(14),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(14),
      checklist: {
        confirmedWitsStudent: true,
        answersComplete: true,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'Confirmed Wits student; waitlisted until we onboard another process mentor.',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(3),
      statusHistory: [
        {
          id: 'hist_sample_5a',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(14),
        },
        {
          id: 'hist_sample_5b',
          fromStatus: 'Applied',
          toStatus: 'Waitlisted',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(3),
          note: 'Placed on waitlist due to current mentor capacity in discipline.',
        },
      ],
      submittedAt: isoDaysAgo(14),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'mapp_sample_rejected_mentor',
      personId: 'mper_sample_mentor_rejected',
      role: 'mentor',
      cycle: '2026/27',
      status: 'Rejected',
      fullName: 'Devon Naidoo (Sample)',
      email: 'devon.naidoo.sample@example.invalid',
      phone: '+27 00 000 0107',
      availability: 'Flexible',
      fieldDiscipline: 'Mining Engineering',
      interests: ['academics'],
      mentorType: 'senior student',
      currentYearOrEmployerTitle: '2nd Year BSc Mining Engineering',
      linkedInUrl: '',
      yearsOfExperience: 0,
      helpAreas: ['academics'],
      whyMentor: 'Want to help first-year students with maths.',
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2026/27)',
      codeOfConductAcceptedAt: isoDaysAgo(12),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(12),
      checklist: {
        eligibilityCriteriaMet: false,
        linkedInOrReferenceChecked: false,
        introCallDone: false,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'Does not meet minimum 3rd-year student mentor requirement.',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(5),
      statusHistory: [
        {
          id: 'hist_sample_6a',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(12),
        },
        {
          id: 'hist_sample_6b',
          fromStatus: 'Applied',
          toStatus: 'Rejected',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(5),
          note: 'Invited to apply again in 3rd year.',
        },
      ],
      submittedAt: isoDaysAgo(12),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: 'mapp_sample_old_rejected_2025',
      personId: 'mper_sample_old_rejected_2025',
      role: 'mentee',
      cycle: '2025/26',
      status: 'Rejected',
      fullName: 'Kagiso Mahlangu (Sample)',
      email: 'kagiso.mahlangu.sample@example.invalid',
      phone: '+27 00 000 0299',
      availability: 'Afternoons',
      studentNumber: '2519004',
      yearOfStudy: '1st Year',
      fieldDiscipline: 'Mining Engineering',
      interests: ['Study habits'],
      goals: 'Seeking peer study tips.',
      preferredContactMethod: 'Email',
      comfortableAnyGender: true,
      codeOfConductAccepted: true,
      codeOfConductVersion: 'v1.0 (2025/26)',
      codeOfConductAcceptedAt: isoDaysAgo(240),
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: isoDaysAgo(240),
      privacyNoticeVersion: 'v1.0',
      programmeEmailsConsent: false,
      anonymisedReportsConsent: false,
      checklist: {
        confirmedWitsStudent: false,
        answersComplete: false,
        codeOfConductAccepted: true,
      },
      reviewerNotes: 'Incomplete application > 6 months ago (retention review sample).',
      lastReviewedByUid: 'uid_wim_chairperson_admin',
      lastReviewedByName: 'WIM Chairperson',
      lastReviewedAt: isoDaysAgo(225),
      statusHistory: [
        {
          id: 'hist_sample_old_1',
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: isoDaysAgo(240),
        },
        {
          id: 'hist_sample_old_2',
          fromStatus: 'Applied',
          toStatus: 'Rejected',
          changedByUid: 'uid_wim_chairperson_admin',
          changedByName: 'WIM Chairperson',
          changedAt: isoDaysAgo(225),
          note: 'Past retention threshold sample.',
        },
      ],
      submittedAt: isoDaysAgo(240),
      updatedAt: isoDaysAgo(225),
    },
  ];

  const pairings: MentorshipPairing[] = [
    {
      id: 'mpair_sample_1',
      mentorId: 'mper_sample_mentor_1',
      menteeIds: ['mper_sample_mentee_1', 'mper_sample_mentee_2'],
      startDate: shiftIsoDate(today, -95),
      endDate: '',
      status: 'active',
      cycle: '2026/27',
      notes: 'Group bi-weekly mentorship catch-up (2 mentees · at cap).',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mpair_sample_2',
      mentorId: 'mper_sample_mentor_2',
      menteeIds: ['mper_sample_mentee_3'],
      startDate: shiftIsoDate(today, -70),
      endDate: '',
      status: 'active',
      cycle: '2026/27',
      notes: 'Focused on tailings and sustainability pathways.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mpair_sample_3',
      mentorId: 'mper_sample_mentor_3',
      menteeIds: ['mper_sample_mentee_4'],
      startDate: shiftIsoDate(today, -65),
      endDate: '',
      status: 'active',
      cycle: '2026/27',
      notes: 'No recent check-in recorded (demonstrates 30+ day overdue alert).',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mpair_sample_prev_1',
      mentorId: 'mper_sample_prev_mentor',
      menteeIds: ['mper_sample_prev_mentee'],
      startDate: shiftIsoDate(today, -410),
      endDate: shiftIsoDate(today, -140),
      status: 'ended',
      cycle: '2025/26',
      notes: 'Successfully concluded 2025/26 cycle pairing.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mpair_sample_2024_1',
      mentorId: 'mper_sample_2024_mentor',
      menteeIds: ['mper_sample_2024_mentee'],
      startDate: shiftIsoDate(today, -880),
      endDate: shiftIsoDate(today, -760),
      status: 'ended',
      cycle: '2024/25',
      notes: 'Archived 2024/25 cycle pairing (>2 years ended).',
      createdAt: isoDaysAgo(880),
      updatedAt: isoDaysAgo(760),
    },
  ];

  const checkIns: MentorshipCheckIn[] = [
    {
      id: 'mchk_sample_1',
      pairingId: 'mpair_sample_1',
      date: shiftIsoDate(today, -88),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'in person',
      note: 'Introductory coffee on campus; aligned on vac-work timeline and CV targets.',
      issueFlagged: false,
      nextCheckInDate: shiftIsoDate(today, -58),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_2',
      pairingId: 'mpair_sample_1',
      date: shiftIsoDate(today, -45),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'WhatsApp',
      note: 'Reviewed second-year mine design assignment and vac-work cover letters.',
      issueFlagged: false,
      nextCheckInDate: shiftIsoDate(today, -15),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_3',
      pairingId: 'mpair_sample_1',
      date: shiftIsoDate(today, -11),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'call',
      note: 'Strong progress; both mentees submitted applications ahead of deadline.',
      issueFlagged: false,
      nextCheckInDate: shiftIsoDate(today, 14),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_4',
      pairingId: 'mpair_sample_2',
      date: shiftIsoDate(today, -39),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'call',
      note: 'Initial career mapping call and ESG seminar prep.',
      issueFlagged: false,
      nextCheckInDate: shiftIsoDate(today, -10),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_5',
      pairingId: 'mpair_sample_2',
      date: shiftIsoDate(today, -8),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'WhatsApp',
      note: 'Mentee requested urgent mock interview support before bursary panel next week.',
      issueFlagged: true,
      nextCheckInDate: shiftIsoDate(today, 3),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_6',
      pairingId: 'mpair_sample_3',
      date: shiftIsoDate(today, -42),
      loggedBy: 'Mentorship Lead (Sample)',
      channel: 'in person',
      note: 'Met after geology seminar; agreed to check in after field mapping module.',
      issueFlagged: false,
      nextCheckInDate: shiftIsoDate(today, -12),
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_7',
      pairingId: 'mpair_sample_prev_1',
      date: shiftIsoDate(today, -180),
      loggedBy: 'Chairperson (Sample)',
      channel: 'call',
      note: 'End-of-cycle wrap-up; mentee secured graduate offer.',
      issueFlagged: false,
      nextCheckInDate: '',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'mchk_sample_2024_1',
      pairingId: 'mpair_sample_2024_1',
      date: shiftIsoDate(today, -775),
      loggedBy: 'Palesa Motsoeneng (Sample)',
      channel: 'in person',
      note: 'Final geology field mapping wrap-up check-in for 2024/25.',
      issueFlagged: false,
      nextCheckInDate: '',
      createdAt: isoDaysAgo(775),
      updatedAt: isoDaysAgo(775),
    },
  ];

  const reMatchRequests: ReMatchRequest[] = [
    {
      id: 'rmreq_sample_1',
      cycle: '2026/27',
      pairingId: 'mpair_sample_3',
      requesterUid: 'uid_sample_mpho',
      requesterPersonId: 'mper_sample_mentee_4',
      requesterName: 'Mpho Khumalo (Sample)',
      requesterRole: 'Mentee',
      reason: 'schedule conflict',
      privateNote:
        'Friday afternoon lab blocks consistently clash with mentor availability — would appreciate a weekday evening mentor match.',
      status: 'Open',
      createdAt: isoDaysAgo(2),
      updatedAt: isoDaysAgo(2),
    },
  ];

  const surveys: MentorshipSurveyResponse[] = [
    {
      id: 'msurv_sample_1',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentor_1',
      role: 'mentor',
      ratings: {
        overallSatisfaction: 5,
        mentorSupport: 5,
        communication: 5,
        goalsProgress: 5,
      },
      quote:
        'Watching Wits mining students prepare confidently for vacation work interviews has been the highlight of my year.',
      consentToQuote: true,
      createdAt: isoDaysAgo(4),
      updatedAt: isoDaysAgo(4),
    },
    {
      id: 'msurv_sample_2',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentor_2',
      role: 'mentor',
      ratings: {
        overallSatisfaction: 5,
        mentorSupport: 4,
        communication: 4,
        goalsProgress: 5,
      },
      quote:
        'Structured fortnightly check-ins made it straightforward to share practical tailings and ESG insights.',
      consentToQuote: true,
      createdAt: isoDaysAgo(5),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: 'msurv_sample_3',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentor_3',
      role: 'mentor',
      ratings: {
        overallSatisfaction: 4,
        mentorSupport: 4,
        communication: 3,
        goalsProgress: 4,
      },
      quote: 'Prefer not to have this comment quoted externally.',
      consentToQuote: false,
      createdAt: isoDaysAgo(6),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: 'msurv_sample_4',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentee_2',
      role: 'mentee',
      ratings: {
        overallSatisfaction: 5,
        mentorSupport: 5,
        communication: 5,
        goalsProgress: 5,
      },
      quote:
        'My mentor reviewed my technical CV line by line and helped me secure my first mine-site vac work placement.',
      consentToQuote: true,
      createdAt: isoDaysAgo(3),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'msurv_sample_5',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentee_3',
      role: 'mentee',
      ratings: {
        overallSatisfaction: 5,
        mentorSupport: 5,
        communication: 4,
        goalsProgress: 5,
      },
      quote:
        'Having an industry mentor ahead of bursary panel interviews gave me practical clarity and real confidence.',
      consentToQuote: true,
      createdAt: isoDaysAgo(2),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'msurv_sample_6',
      cycle: '2026/27',
      responderPersonId: 'mper_sample_mentee_4',
      role: 'mentee',
      ratings: {
        overallSatisfaction: 4,
        mentorSupport: 3,
        communication: 3,
        goalsProgress: 4,
      },
      quote: 'Internal feedback — exclude unless anonymised report consent is enabled.',
      consentToQuote: true,
      createdAt: isoDaysAgo(1),
      updatedAt: isoDaysAgo(1),
    },
  ];

  return {
    people,
    applications,
    pairings,
    checkIns,
    reMatchRequests,
    surveys,
    settings: {
      ...DEFAULT_SETTINGS,
      eligibility: { ...DEFAULT_ELIGIBILITY },
      codeOfConduct: { ...DEFAULT_CODE_OF_CONDUCT },
    },
  };
}

function loadOrSeed<T>(key: string, fallbackFactory: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // ignore storage errors and fall back
  }
  const initial = fallbackFactory();
  try {
    localStorage.setItem(key, JSON.stringify(initial));
  } catch {
    // ignore quota errors
  }
  return initial;
}

function saveToStorage<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

class LocalStorageMentorshipRepository implements MentorshipRepository {
  private peopleListeners = new Set<(people: MentorshipPerson[]) => void>();
  private applicationListeners = new Set<(applications: MentorshipApplication[]) => void>();
  private pairingListeners = new Set<(pairings: MentorshipPairing[]) => void>();
  private checkInListeners = new Set<(checkIns: MentorshipCheckIn[]) => void>();
  private reMatchListeners = new Set<() => void>();
  private surveyListeners = new Set<() => void>();
  private settingsListeners = new Set<(settings: MentorshipSettings) => void>();

  private getSeededCache() {
    const seed = buildSeedData();
    return seed;
  }

  private readPeople(): MentorshipPerson[] {
    return loadOrSeed(STORAGE_KEYS.PEOPLE, () => this.getSeededCache().people);
  }

  private writePeople(people: MentorshipPerson[]): void {
    saveToStorage(STORAGE_KEYS.PEOPLE, people);
    this.peopleListeners.forEach((cb) => cb([...people]));
  }

  private readApplications(): MentorshipApplication[] {
    return loadOrSeed(STORAGE_KEYS.APPLICATIONS, () => this.getSeededCache().applications);
  }

  private writeApplications(applications: MentorshipApplication[]): void {
    saveToStorage(STORAGE_KEYS.APPLICATIONS, applications);
    this.applicationListeners.forEach((cb) => cb([...applications]));
  }

  private readPairings(): MentorshipPairing[] {
    return loadOrSeed(STORAGE_KEYS.PAIRINGS, () => this.getSeededCache().pairings);
  }

  private writePairings(pairings: MentorshipPairing[]): void {
    saveToStorage(STORAGE_KEYS.PAIRINGS, pairings);
    this.pairingListeners.forEach((cb) => cb([...pairings]));
  }

  private readCheckIns(): MentorshipCheckIn[] {
    return loadOrSeed(STORAGE_KEYS.CHECKINS, () => this.getSeededCache().checkIns);
  }

  private writeCheckIns(checkIns: MentorshipCheckIn[]): void {
    saveToStorage(STORAGE_KEYS.CHECKINS, checkIns);
    this.checkInListeners.forEach((cb) => cb([...checkIns]));
  }

  private readReMatchRequests(): ReMatchRequest[] {
    return loadOrSeed(
      STORAGE_KEYS.REMATCH_REQUESTS,
      () => this.getSeededCache().reMatchRequests
    );
  }

  private writeReMatchRequests(requests: ReMatchRequest[]): void {
    saveToStorage(STORAGE_KEYS.REMATCH_REQUESTS, requests);
    this.reMatchListeners.forEach((cb) => cb());
  }

  private readSurveys(): MentorshipSurveyResponse[] {
    return loadOrSeed(STORAGE_KEYS.SURVEYS, () => this.getSeededCache().surveys);
  }

  private writeSurveys(surveys: MentorshipSurveyResponse[]): void {
    saveToStorage(STORAGE_KEYS.SURVEYS, surveys);
    this.surveyListeners.forEach((cb) => cb());
  }

  private readSettings(): MentorshipSettings {
    const loaded = loadOrSeed(STORAGE_KEYS.SETTINGS, () => this.getSeededCache().settings);
    const loadedElig = loaded.eligibility;
    const loadedCoC = loaded.codeOfConduct;
    const loadedCycles =
      Array.isArray(loaded.cycles) && loaded.cycles.length > 0
        ? loaded.cycles
        : [...DEFAULT_MENTORSHIP_CYCLES];
    const mergedCycles = loadedCycles.includes('2024/25')
      ? loadedCycles
      : [...loadedCycles, '2024/25'];

    return {
      cycles: mergedCycles,
      archivedCycles: Array.isArray(loaded.archivedCycles)
        ? loaded.archivedCycles
        : ['2024/25'],
      activeCycle: loaded.activeCycle || DEFAULT_MENTORSHIP_CYCLES[0],
      maxMenteesPerMentor:
        typeof loaded.maxMenteesPerMentor === 'number' && loaded.maxMenteesPerMentor >= 1
          ? loaded.maxMenteesPerMentor
          : 2,
      overdueDaysThreshold:
        typeof loaded.overdueDaysThreshold === 'number' && loaded.overdueDaysThreshold >= 1
          ? loaded.overdueDaysThreshold
          : 30,
      eligibility: {
        minStudentMentorYear:
          typeof loadedElig?.minStudentMentorYear === 'number' &&
          loadedElig.minStudentMentorYear >= 1
            ? loadedElig.minStudentMentorYear
            : DEFAULT_ELIGIBILITY.minStudentMentorYear,
        minIndustryMentorYearsExperience:
          typeof loadedElig?.minIndustryMentorYearsExperience === 'number' &&
          loadedElig.minIndustryMentorYearsExperience >= 0
            ? loadedElig.minIndustryMentorYearsExperience
            : DEFAULT_ELIGIBILITY.minIndustryMentorYearsExperience,
        minCheckInsPerTerm:
          typeof loadedElig?.minCheckInsPerTerm === 'number' && loadedElig.minCheckInsPerTerm >= 1
            ? loadedElig.minCheckInsPerTerm
            : DEFAULT_ELIGIBILITY.minCheckInsPerTerm,
      },
      codeOfConduct: {
        version: loadedCoC?.version?.trim() || DEFAULT_CODE_OF_CONDUCT.version,
        text: loadedCoC?.text?.trim() || DEFAULT_CODE_OF_CONDUCT.text,
        updatedAt: loadedCoC?.updatedAt || DEFAULT_CODE_OF_CONDUCT.updatedAt,
        updatedBy: loadedCoC?.updatedBy || DEFAULT_CODE_OF_CONDUCT.updatedBy,
      },
    };
  }

  private assertCycleWritable(cycle: string): void {
    const settings = this.readSettings();
    if (settings.archivedCycles.includes(cycle)) {
      throw new Error(
        `Cycle ${cycle} is archived and read-only. Unarchive it in Settings (Chairperson only) to make changes.`
      );
    }
  }

  private writeSettings(settings: MentorshipSettings): void {
    saveToStorage(STORAGE_KEYS.SETTINGS, settings);
    this.settingsListeners.forEach((cb) => cb({ ...settings }));
  }

  /**
   * Keeps participant status (`active` vs `unmatched`) aligned with active pairings in the same cycle.
   * Respects `withdrawn` and `applied` statuses so unapproved/withdrawn participants are never auto-activated.
   */
  private syncPersonStatusesFromPairings(pairings: MentorshipPairing[]): void {
    const people = this.readPeople();
    const activeByCycle = new Map<string, Set<string>>();

    for (const pairing of pairings) {
      if (pairing.status !== 'active') continue;
      const set = activeByCycle.get(pairing.cycle) ?? new Set<string>();
      set.add(pairing.mentorId);
      pairing.menteeIds.forEach((id) => set.add(id));
      activeByCycle.set(pairing.cycle, set);
    }

    const now = new Date().toISOString();
    let changed = false;

    const updated = people.map((person) => {
      if (person.status === 'withdrawn' || person.status === 'applied') return person;
      const isInActivePairing = activeByCycle.get(person.cycle)?.has(person.id) ?? false;
      if (isInActivePairing && person.status !== 'active') {
        changed = true;
        return { ...person, status: 'active' as const, updatedAt: now };
      }
      if (!isInActivePairing && person.status === 'active') {
        changed = true;
        return { ...person, status: 'unmatched' as const, updatedAt: now };
      }
      return person;
    });

    if (changed) {
      this.writePeople(updated);
    }
  }

  private assertApprovedParticipantsForPairing(
    mentorId: string,
    menteeIds: string[]
  ): void {
    const people = this.readPeople();
    const applications = this.readApplications();
    const mentor = people.find((p) => p.id === mentorId);
    if (!mentor) {
      throw new Error('Selected mentor record was not found.');
    }
    if (!isPersonApprovedForPairing(mentor, applications)) {
      throw new Error(
        `${mentor.fullName} cannot be paired yet because their application status is not Approved.`
      );
    }

    for (const mId of menteeIds) {
      const mentee = people.find((p) => p.id === mId);
      if (!mentee) {
        throw new Error('Selected mentee record was not found.');
      }
      if (!isPersonApprovedForPairing(mentee, applications)) {
        throw new Error(
          `${mentee.fullName} cannot be paired yet because their application status is not Approved.`
        );
      }
    }
  }

  subscribePeople(onChange: (people: MentorshipPerson[]) => void): () => void {
    this.peopleListeners.add(onChange);
    onChange(this.readPeople());
    return () => {
      this.peopleListeners.delete(onChange);
    };
  }

  subscribeApplications(
    actor: AuthUser,
    onChange: (applications: MentorshipApplication[]) => void
  ): () => void {
    // Mirrors Firestore rule: Mentor/Mentee roles may never read applicant records.
    if (!actor || isParticipantRole(actor.role)) {
      onChange([]);
      return () => {};
    }
    this.applicationListeners.add(onChange);
    onChange(this.readApplications());
    return () => {
      this.applicationListeners.delete(onChange);
    };
  }

  subscribePairings(onChange: (pairings: MentorshipPairing[]) => void): () => void {
    this.pairingListeners.add(onChange);
    onChange(this.readPairings());
    return () => {
      this.pairingListeners.delete(onChange);
    };
  }

  subscribeCheckIns(onChange: (checkIns: MentorshipCheckIn[]) => void): () => void {
    this.checkInListeners.add(onChange);
    onChange(this.readCheckIns());
    return () => {
      this.checkInListeners.delete(onChange);
    };
  }

  subscribeSettings(onChange: (settings: MentorshipSettings) => void): () => void {
    this.settingsListeners.add(onChange);
    onChange(this.readSettings());
    return () => {
      this.settingsListeners.delete(onChange);
    };
  }

  /* =========================================================
     PUBLIC APPLICATION ENDPOINTS (CREATE-ONLY)
     ========================================================= */

  getPublicApplicationConfig() {
    const settings = this.readSettings();
    return {
      activeCycle: settings.activeCycle,
      eligibility: { ...settings.eligibility },
      codeOfConduct: { ...settings.codeOfConduct },
    };
  }

  checkApplicationEmailExists(email: string, cycle?: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    const targetCycle = cycle || this.readSettings().activeCycle;
    const existingApp = this.readApplications().some(
      (a) => a.cycle === targetCycle && a.email.trim().toLowerCase() === normalized
    );
    if (existingApp) return true;
    return this.readPeople().some(
      (p) => p.cycle === targetCycle && p.email.trim().toLowerCase() === normalized
    );
  }

  async submitPublicApplication(
    input: PublicApplicationSubmitInput
  ): Promise<PublicApplicationReceipt> {
    const settings = this.readSettings();
    const targetCycle = input.cycle || settings.activeCycle;
    this.assertCycleWritable(targetCycle);
    const normalizedEmail = input.email.trim().toLowerCase();

    if (!input.fullName.trim()) {
      throw new Error('Full name is required.');
    }
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!input.codeOfConductAccepted) {
      throw new Error('You must agree to the Mentorship Code of Conduct before submitting.');
    }
    if (!input.detailsStorageConsentAccepted) {
      throw new Error('You must consent to WIM storing your details for the mentorship programme.');
    }

    if (this.checkApplicationEmailExists(normalizedEmail, targetCycle)) {
      throw new Error(
        `An application or participant record for ${normalizedEmail} already exists for the ${targetCycle} cycle.`
      );
    }

    const phone = (input.phone ?? '').trim();
    const fieldDiscipline = (input.fieldDiscipline ?? '').trim();
    const studentNumber = (input.studentNumber ?? '').trim();
    const yearOfStudy = (input.yearOfStudy ?? '').trim();
    const goals = (input.goals ?? '').trim();
    const currentYearOrEmployerTitle = (input.currentYearOrEmployerTitle ?? '').trim();
    const linkedInUrl = (input.linkedInUrl ?? '').trim();
    const helpAreas = input.helpAreas ?? [];
    const whyMentor = (input.whyMentor ?? '').trim();

    if (input.role === 'mentee') {
      if (!studentNumber) {
        throw new Error('Student number is required for mentee applications.');
      }
      if (!yearOfStudy) {
        throw new Error('Year of study is required for mentee applications.');
      }
      if (!fieldDiscipline) {
        throw new Error('Programme / discipline is required.');
      }
      if (!goals) {
        throw new Error('Please tell us what you want from a mentor.');
      }
      if (typeof input.comfortableAnyGender !== 'boolean') {
        throw new Error('Please indicate whether you are comfortable with a mentor of any gender.');
      }
    } else {
      if (!input.mentorType) {
        throw new Error('Please select your mentor category.');
      }
      if (!currentYearOrEmployerTitle) {
        throw new Error('Please provide your current year of study or employer and job title.');
      }
      if (linkedInUrl && !isValidHttpUrl(linkedInUrl)) {
        throw new Error('LinkedIn URL must start with http:// or https://.');
      }
      if (helpAreas.length === 0) {
        throw new Error('Please select at least one area you can help mentees with.');
      }
      if (!whyMentor) {
        throw new Error('Please share why you would like to be a mentor.');
      }
    }

    const now = new Date().toISOString();
    const personId = generateId('mper');
    const applicationId = generateId('mapp');
    const interests =
      input.role === 'mentee'
        ? input.interests
        : Array.from(new Set([...helpAreas, ...input.interests]));

    const yearSummary =
      input.role === 'mentee'
        ? yearOfStudy
        : input.mentorType === 'senior student' || input.mentorType === 'postgraduate'
          ? currentYearOrEmployerTitle
          : `${currentYearOrEmployerTitle} · ${input.yearsOfExperience ?? 0} yrs exp`;

    const person: MentorshipPerson = {
      id: personId,
      fullName: input.fullName.trim(),
      role: input.role,
      email: normalizedEmail,
      phone,
      yearOfStudy: yearSummary,
      fieldDiscipline,
      interests,
      availability: input.availability.trim(),
      goals: input.role === 'mentee' ? goals : whyMentor,
      status: 'applied',
      approvalStatus: 'Applied',
      applicationId,
      studentNumber: input.role === 'mentee' ? studentNumber : undefined,
      mentorType: input.role === 'mentor' ? input.mentorType : undefined,
      linkedInUrl: input.role === 'mentor' ? linkedInUrl : undefined,
      yearsOfExperience: input.role === 'mentor' ? input.yearsOfExperience : undefined,
      cycle: targetCycle,
      notes: 'Submitted via public mentorship application form.',
      privacyNoticeVersion: input.privacyNoticeVersion || 'v1.0',
      programmeEmailsConsent: Boolean(input.programmeEmailsConsent),
      anonymisedReportsConsent: Boolean(input.anonymisedReportsConsent),
      createdAt: now,
      updatedAt: now,
    };

    const checklist: ApplicationReviewerChecklist =
      input.role === 'mentee'
        ? {
            confirmedWitsStudent: false,
            answersComplete: false,
            codeOfConductAccepted: true,
          }
        : {
            eligibilityCriteriaMet: false,
            linkedInOrReferenceChecked: false,
            introCallDone: false,
            codeOfConductAccepted: true,
          };

    const application: MentorshipApplication = {
      id: applicationId,
      personId,
      role: input.role,
      cycle: targetCycle,
      status: 'Applied',
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      phone,
      availability: input.availability.trim(),
      fieldDiscipline,
      interests,
      studentNumber: input.role === 'mentee' ? studentNumber : '',
      yearOfStudy: input.role === 'mentee' ? yearOfStudy : '',
      goals: input.role === 'mentee' ? goals : '',
      preferredContactMethod:
        input.role === 'mentee' ? input.preferredContactMethod : undefined,
      comfortableAnyGender:
        input.role === 'mentee' ? input.comfortableAnyGender : undefined,
      mentorType: input.role === 'mentor' ? input.mentorType : undefined,
      currentYearOrEmployerTitle:
        input.role === 'mentor' ? currentYearOrEmployerTitle : '',
      linkedInUrl: input.role === 'mentor' ? linkedInUrl : '',
      yearsOfExperience:
        input.role === 'mentor' ? input.yearsOfExperience : undefined,
      helpAreas: input.role === 'mentor' ? helpAreas : [],
      whyMentor: input.role === 'mentor' ? whyMentor : '',
      codeOfConductAccepted: true,
      codeOfConductVersion: settings.codeOfConduct.version,
      codeOfConductAcceptedAt: now,
      detailsStorageConsentAccepted: true,
      detailsStorageConsentAt: now,
      privacyNoticeVersion: input.privacyNoticeVersion || 'v1.0',
      programmeEmailsConsent: Boolean(input.programmeEmailsConsent),
      anonymisedReportsConsent: Boolean(input.anonymisedReportsConsent),
      checklist,
      reviewerNotes: '',
      statusHistory: [
        {
          id: generateId('hist'),
          toStatus: 'Applied',
          changedByUid: 'public',
          changedByName: 'Applicant submission',
          changedAt: now,
        },
      ],
      submittedAt: now,
      updatedAt: now,
    };

    const people = this.readPeople();
    const applications = this.readApplications();
    this.writePeople([person, ...people]);
    this.writeApplications([application, ...applications]);

    return {
      applicationId,
      personId,
      fullName: application.fullName,
      role: application.role,
      cycle: application.cycle,
      submittedAt: now,
      codeOfConductVersion: application.codeOfConductVersion,
      codeOfConductAcceptedAt: now,
    };
  }

  /* =========================================================
     REVIEWER WORKFLOW (CHAIRPERSON & MENTORSHIP LEAD)
     ========================================================= */

  async updateApplicationReview(
    actor: AuthUser,
    applicationId: string,
    updates: {
      checklist?: ApplicationReviewerChecklist;
      reviewerNotes?: string;
      status?: MentorshipApplicationStatus;
      statusNote?: string;
    }
  ): Promise<MentorshipApplication> {
    if (!actor || !isMentorshipEditorRole(actor.role)) {
      throw new Error(
        'Access denied: only the Chairperson or Mentorship Lead can review mentorship applications.'
      );
    }

    const applications = this.readApplications();
    const index = applications.findIndex((a) => a.id === applicationId);
    if (index === -1) {
      throw new Error('Application record not found.');
    }

    const current = applications[index];
    this.assertCycleWritable(current.cycle);
    const now = new Date().toISOString();
    const nextStatus = updates.status ?? current.status;
    const statusChanged = nextStatus !== current.status;

    const historyEntry: ApplicationStatusHistoryEntry | null =
      statusChanged || updates.statusNote?.trim()
        ? {
            id: generateId('hist'),
            fromStatus: current.status,
            toStatus: nextStatus,
            changedByUid: actor.uid,
            changedByName: actor.displayName,
            changedAt: now,
            note: updates.statusNote?.trim() || undefined,
          }
        : null;

    const updatedApp: MentorshipApplication = {
      ...current,
      checklist: updates.checklist ?? current.checklist,
      reviewerNotes:
        updates.reviewerNotes !== undefined ? updates.reviewerNotes : current.reviewerNotes,
      status: nextStatus,
      lastReviewedByUid: actor.uid,
      lastReviewedByName: actor.displayName,
      lastReviewedAt: now,
      statusHistory: historyEntry
        ? [...current.statusHistory, historyEntry]
        : current.statusHistory,
      updatedAt: now,
    };

    const nextApplications = [...applications];
    nextApplications[index] = updatedApp;
    this.writeApplications(nextApplications);

    // Synchronize linked MentorshipPerson status & approvalStatus
    const people = this.readPeople();
    const pairings = this.readPairings();
    const personIdx = people.findIndex(
      (p) =>
        p.id === updatedApp.personId ||
        (p.cycle === updatedApp.cycle &&
          p.email.trim().toLowerCase() === updatedApp.email.trim().toLowerCase() &&
          p.role === updatedApp.role)
    );

    if (personIdx >= 0) {
      const targetPerson = people[personIdx];
      const hasActivePairing = pairings.some(
        (pair) =>
          pair.cycle === targetPerson.cycle &&
          pair.status === 'active' &&
          (targetPerson.role === 'mentor'
            ? pair.mentorId === targetPerson.id
            : pair.menteeIds.includes(targetPerson.id))
      );

      let nextPersonStatus = targetPerson.status;
      if (nextStatus === 'Approved') {
        nextPersonStatus = hasActivePairing ? 'active' : 'unmatched';
      } else if (nextStatus === 'Rejected') {
        nextPersonStatus = 'withdrawn';
      } else {
        nextPersonStatus = 'applied';
      }

      const nextPeople = [...people];
      nextPeople[personIdx] = {
        ...targetPerson,
        status: nextPersonStatus,
        approvalStatus: nextStatus,
        applicationId: updatedApp.id,
        updatedAt: now,
      };
      this.writePeople(nextPeople);
    }

    return updatedApp;
  }

  async createPerson(input: MentorshipPersonInput): Promise<MentorshipPerson> {
    this.assertCycleWritable(input.cycle);
    const people = this.readPeople();
    const now = new Date().toISOString();
    const next: MentorshipPerson = {
      ...input,
      approvalStatus:
        input.approvalStatus ??
        (input.status === 'applied' ? 'Applied' : input.status === 'withdrawn' ? 'Rejected' : 'Approved'),
      id: generateId('mper'),
      createdAt: now,
      updatedAt: now,
    };
    this.writePeople([next, ...people]);
    return next;
  }

  async updatePerson(
    id: string,
    updates: Partial<MentorshipPersonInput>
  ): Promise<MentorshipPerson> {
    const people = this.readPeople();
    const index = people.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('Person record not found.');
    this.assertCycleWritable(people[index].cycle);
    if (updates.cycle && updates.cycle !== people[index].cycle) {
      this.assertCycleWritable(updates.cycle);
    }
    const updated: MentorshipPerson = {
      ...people[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const next = [...people];
    next[index] = updated;
    this.writePeople(next);
    return updated;
  }

  async deletePerson(id: string): Promise<void> {
    const people = this.readPeople();
    const target = people.find((p) => p.id === id);
    if (target) {
      this.assertCycleWritable(target.cycle);
    }
    this.writePeople(people.filter((p) => p.id !== id));

    const applications = this.readApplications();
    const filteredApps = applications.filter((a) => a.personId !== id);
    if (filteredApps.length !== applications.length) {
      this.writeApplications(filteredApps);
    }

    // Clean up references in pairings
    const pairings = this.readPairings();
    const nextPairings: MentorshipPairing[] = [];
    const deletedPairingIds = new Set<string>();

    for (const pairing of pairings) {
      if (pairing.mentorId === id) {
        deletedPairingIds.add(pairing.id);
        continue;
      }
      if (pairing.menteeIds.includes(id)) {
        const remainingMentees = pairing.menteeIds.filter((mid) => mid !== id);
        if (remainingMentees.length === 0) {
          deletedPairingIds.add(pairing.id);
          continue;
        }
        nextPairings.push({
          ...pairing,
          menteeIds: remainingMentees,
          updatedAt: new Date().toISOString(),
        });
      } else {
        nextPairings.push(pairing);
      }
    }

    if (deletedPairingIds.size > 0 || nextPairings.length !== pairings.length) {
      this.writePairings(nextPairings);
    }
    if (deletedPairingIds.size > 0) {
      const checkIns = this.readCheckIns();
      this.writeCheckIns(checkIns.filter((c) => !deletedPairingIds.has(c.pairingId)));
    }
  }

  async createPairing(input: MentorshipPairingInput): Promise<MentorshipPairing> {
    this.assertCycleWritable(input.cycle);
    this.assertApprovedParticipantsForPairing(input.mentorId, input.menteeIds);
    const pairings = this.readPairings();
    const now = new Date().toISOString();
    const today = getTodayIsoDate();
    const next: MentorshipPairing = {
      ...input,
      id: generateId('mpair'),
      createdAt: now,
      updatedAt: now,
    };

    let updatedPairings = [next, ...pairings];

    // If this pairing replaces an earlier pairing from a re-match workflow,
    // link both pairings bidirectionally, end the prior pairing as 're-matched',
    // and resolve any open/paused re-match requests for that prior pairing.
    if (input.replacesPairingId) {
      updatedPairings = updatedPairings.map((p) => {
        if (p.id !== input.replacesPairingId) return p;
        return {
          ...p,
          status: 'ended' as const,
          outcome: p.outcome ?? 're-matched',
          endDate: p.endDate || today,
          replacedByPairingId: next.id,
          updatedAt: now,
        };
      });

      const requests = this.readReMatchRequests();
      let reqChanged = false;
      const nextRequests = requests.map((req) => {
        if (req.pairingId === input.replacesPairingId && req.status !== 'Resolved') {
          reqChanged = true;
          return {
            ...req,
            status: 'Resolved' as const,
            resolutionOutcome: 're-matched' as const,
            replacementPairingId: next.id,
            handledAt: now,
            updatedAt: now,
          };
        }
        return req;
      });
      if (reqChanged) {
        this.writeReMatchRequests(nextRequests);
      }
    }

    this.writePairings(updatedPairings);
    this.syncPersonStatusesFromPairings(updatedPairings);
    return next;
  }

  async updatePairing(
    id: string,
    updates: Partial<MentorshipPairingInput>
  ): Promise<MentorshipPairing> {
    const pairings = this.readPairings();
    const index = pairings.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('Pairing record not found.');
    this.assertCycleWritable(pairings[index].cycle);
    if (updates.cycle && updates.cycle !== pairings[index].cycle) {
      this.assertCycleWritable(updates.cycle);
    }
    const nextMentorId = updates.mentorId ?? pairings[index].mentorId;
    const nextMenteeIds = updates.menteeIds ?? pairings[index].menteeIds;
    if (updates.status !== 'ended') {
      this.assertApprovedParticipantsForPairing(nextMentorId, nextMenteeIds);
    }
    const updated: MentorshipPairing = {
      ...pairings[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const next = [...pairings];
    next[index] = updated;
    this.writePairings(next);
    this.syncPersonStatusesFromPairings(next);
    return updated;
  }

  async deletePairing(id: string): Promise<void> {
    const pairings = this.readPairings();
    const target = pairings.find((p) => p.id === id);
    if (target) {
      this.assertCycleWritable(target.cycle);
    }
    const nextPairings = pairings.filter((p) => p.id !== id);
    this.writePairings(nextPairings);
    this.syncPersonStatusesFromPairings(nextPairings);

    const checkIns = this.readCheckIns();
    this.writeCheckIns(checkIns.filter((c) => c.pairingId !== id));
  }

  async createCheckIn(input: MentorshipCheckInInput): Promise<MentorshipCheckIn> {
    const pairing = this.readPairings().find((p) => p.id === input.pairingId);
    if (pairing) {
      this.assertCycleWritable(pairing.cycle);
    }
    const checkIns = this.readCheckIns();
    const now = new Date().toISOString();
    const next: MentorshipCheckIn = {
      ...input,
      id: generateId('mchk'),
      createdAt: now,
      updatedAt: now,
    };
    const updated = [next, ...checkIns].sort((a, b) => b.date.localeCompare(a.date));
    this.writeCheckIns(updated);
    return next;
  }

  async updateCheckIn(
    id: string,
    updates: Partial<MentorshipCheckInInput>
  ): Promise<MentorshipCheckIn> {
    const checkIns = this.readCheckIns();
    const index = checkIns.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Check-in record not found.');
    const pairing = this.readPairings().find((p) => p.id === checkIns[index].pairingId);
    if (pairing) {
      this.assertCycleWritable(pairing.cycle);
    }
    const updated: MentorshipCheckIn = {
      ...checkIns[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const next = [...checkIns];
    next[index] = updated;
    next.sort((a, b) => b.date.localeCompare(a.date));
    this.writeCheckIns(next);
    return updated;
  }

  async deleteCheckIn(id: string): Promise<void> {
    const checkIns = this.readCheckIns();
    const target = checkIns.find((c) => c.id === id);
    if (target) {
      const pairing = this.readPairings().find((p) => p.id === target.pairingId);
      if (pairing) {
        this.assertCycleWritable(pairing.cycle);
      }
    }
    this.writeCheckIns(checkIns.filter((c) => c.id !== id));
  }

  async updateSettings(updates: Partial<MentorshipSettings>): Promise<MentorshipSettings> {
    const current = this.readSettings();
    const next: MentorshipSettings = {
      ...current,
      ...updates,
      eligibility: updates.eligibility
        ? { ...current.eligibility, ...updates.eligibility }
        : current.eligibility,
      codeOfConduct: updates.codeOfConduct
        ? { ...current.codeOfConduct, ...updates.codeOfConduct }
        : current.codeOfConduct,
    };
    this.writeSettings(next);
    return next;
  }

  async addCycle(cycleName: string): Promise<MentorshipSettings> {
    const trimmed = cycleName.trim();
    if (!trimmed) throw new Error('Cycle name cannot be empty.');
    const current = this.readSettings();
    const cycles = current.cycles.includes(trimmed)
      ? current.cycles
      : [trimmed, ...current.cycles];
    const next: MentorshipSettings = {
      ...current,
      cycles,
      activeCycle: trimmed,
    };
    this.writeSettings(next);
    return next;
  }

  async bulkImportPeople(
    records: MentorshipPersonInput[],
    mode: 'add' | 'merge'
  ): Promise<{ added: number; updated: number }> {
    const cycles = Array.from(new Set(records.map((r) => r.cycle).filter(Boolean)));
    cycles.forEach((c) => this.assertCycleWritable(c));

    const existing = [...this.readPeople()];
    const now = new Date().toISOString();
    let added = 0;
    let updated = 0;

    for (const record of records) {
      const normalizedEmail = record.email.trim().toLowerCase();
      const normalizedName = record.fullName.trim().toLowerCase();

      const matchIndex =
        mode === 'merge'
          ? existing.findIndex(
              (p) =>
                p.cycle === record.cycle &&
                ((normalizedEmail && p.email.trim().toLowerCase() === normalizedEmail) ||
                  p.fullName.trim().toLowerCase() === normalizedName)
            )
          : -1;

      const resolvedApproval =
        record.approvalStatus ??
        (record.status === 'applied'
          ? 'Applied'
          : record.status === 'withdrawn'
            ? 'Rejected'
            : 'Approved');

      if (matchIndex >= 0) {
        existing[matchIndex] = {
          ...existing[matchIndex],
          ...record,
          approvalStatus: record.approvalStatus ?? existing[matchIndex].approvalStatus ?? resolvedApproval,
          updatedAt: now,
        };
        updated += 1;
      } else {
        existing.unshift({
          ...record,
          approvalStatus: resolvedApproval,
          id: generateId('mper'),
          createdAt: now,
          updatedAt: now,
        });
        added += 1;
      }
    }

    this.writePeople(existing);
    return { added, updated };
  }

  async bulkImportPairings(
    records: MentorshipPairingInput[],
    mode: 'add' | 'merge'
  ): Promise<{ added: number; updated: number }> {
    const cycles = Array.from(new Set(records.map((r) => r.cycle).filter(Boolean)));
    cycles.forEach((c) => this.assertCycleWritable(c));

    for (const record of records) {
      this.assertApprovedParticipantsForPairing(record.mentorId, record.menteeIds);
    }

    const existing = [...this.readPairings()];
    const now = new Date().toISOString();
    let added = 0;
    let updated = 0;

    for (const record of records) {
      const matchIndex =
        mode === 'merge'
          ? existing.findIndex(
              (p) => p.mentorId === record.mentorId && p.cycle === record.cycle
            )
          : -1;

      if (matchIndex >= 0) {
        const mergedMentees = Array.from(
          new Set([...existing[matchIndex].menteeIds, ...record.menteeIds])
        );
        existing[matchIndex] = {
          ...existing[matchIndex],
          ...record,
          menteeIds: mergedMentees,
          updatedAt: now,
        };
        updated += 1;
      } else {
        existing.unshift({
          ...record,
          id: generateId('mpair'),
          createdAt: now,
          updatedAt: now,
        });
        added += 1;
      }
    }

    this.writePairings(existing);
    this.syncPersonStatusesFromPairings(existing);
    return { added, updated };
  }

  /* =========================================================
     POPIA ANONYMISATION, RETENTION & DATA EXPORT HELPERS
     (Bypass archived-cycle lock so Chairperson can execute POPIA erasure/retention)
     ========================================================= */

  getAllSnapshot() {
    return {
      people: this.readPeople(),
      applications: this.readApplications(),
      pairings: this.readPairings(),
      checkIns: this.readCheckIns(),
      reMatchRequests: this.readReMatchRequests(),
      surveys: this.readSurveys(),
      settings: this.readSettings(),
    };
  }

  async anonymisePersonData(personId: string): Promise<MentorshipPerson> {
    const people = this.readPeople();
    const idx = people.findIndex((p) => p.id === personId);
    if (idx === -1) {
      throw new Error('Person record not found.');
    }
    const target = people[idx];
    const now = new Date().toISOString();
    const anonLabel =
      target.role === 'mentor' ? 'Anonymised Mentor' : 'Anonymised Mentee';

    const updatedPerson: MentorshipPerson = {
      ...target,
      fullName: anonLabel,
      email: '',
      phone: '',
      studentNumber: undefined,
      linkedInUrl: undefined,
      availability: 'Redacted',
      goals: 'Personal details removed under POPIA erasure.',
      notes: 'Personal details anonymised. Aggregate pairing and check-in counts preserved.',
      anonymisedReportsConsent: false,
      programmeEmailsConsent: false,
      status: target.status === 'active' ? 'withdrawn' : target.status,
      anonymised: true,
      anonymisedAt: now,
      updatedAt: now,
    };

    const nextPeople = [...people];
    nextPeople[idx] = updatedPerson;
    this.writePeople(nextPeople);

    // Also anonymise linked application(s) while preserving aggregate cycle counts
    const apps = this.readApplications();
    let appsChanged = false;
    const nextApps = apps.map((app) => {
      if (app.personId === personId || app.id === target.applicationId) {
        appsChanged = true;
        return {
          ...app,
          fullName: anonLabel,
          email: '',
          phone: '',
          studentNumber: '',
          linkedInUrl: '',
          goals: 'Redacted under POPIA erasure.',
          whyMentor: 'Redacted under POPIA erasure.',
          availability: 'Redacted',
          reviewerNotes: 'Reviewer notes redacted under POPIA erasure.',
          anonymisedReportsConsent: false,
          programmeEmailsConsent: false,
          anonymised: true,
          anonymisedAt: now,
          updatedAt: now,
        };
      }
      return app;
    });
    if (appsChanged) {
      this.writeApplications(nextApps);
    }

    // Scrub person name from loggedBy on check-ins while preserving all check-in counts & metrics
    const checkIns = this.readCheckIns();
    const originalNameLower = target.fullName.trim().toLowerCase();
    let checkInsChanged = false;
    const nextCheckIns = checkIns.map((ci) => {
      if (ci.loggedBy.trim().toLowerCase() === originalNameLower) {
        checkInsChanged = true;
        return {
          ...ci,
          loggedBy: anonLabel,
          updatedAt: now,
        };
      }
      return ci;
    });
    if (checkInsChanged) {
      this.writeCheckIns(nextCheckIns);
    }

    // Redact requester details on re-match requests and quotes on surveys
    const reMatches = this.readReMatchRequests();
    let reMatchChanged = false;
    const nextReMatches = reMatches.map((r) => {
      if (r.requesterPersonId === personId) {
        reMatchChanged = true;
        return {
          ...r,
          requesterName: anonLabel,
          privateNote: r.privateNote ? 'Private note redacted under POPIA erasure.' : '',
          updatedAt: now,
        };
      }
      return r;
    });
    if (reMatchChanged) {
      this.writeReMatchRequests(nextReMatches);
    }

    const surveys = this.readSurveys();
    let surveyChanged = false;
    const nextSurveys = surveys.map((s) => {
      if (s.responderPersonId === personId) {
        surveyChanged = true;
        return {
          ...s,
          quote: '',
          consentToQuote: false,
          updatedAt: now,
        };
      }
      return s;
    });
    if (surveyChanged) {
      this.writeSurveys(nextSurveys);
    }

    return updatedPerson;
  }

  async anonymiseApplicationData(applicationId: string): Promise<MentorshipApplication> {
    const apps = this.readApplications();
    const idx = apps.findIndex((a) => a.id === applicationId);
    if (idx === -1) {
      throw new Error('Application record not found.');
    }
    const target = apps[idx];
    const now = new Date().toISOString();
    const anonLabel =
      target.role === 'mentor' ? 'Anonymised Mentor Applicant' : 'Anonymised Mentee Applicant';

    const updatedApp: MentorshipApplication = {
      ...target,
      fullName: anonLabel,
      email: '',
      phone: '',
      studentNumber: '',
      linkedInUrl: '',
      goals: 'Personal details anonymised under POPIA retention policy.',
      whyMentor: 'Personal details anonymised under POPIA retention policy.',
      availability: 'Redacted',
      reviewerNotes: 'Redacted under POPIA retention policy.',
      anonymised: true,
      anonymisedAt: now,
      updatedAt: now,
    };

    const nextApps = [...apps];
    nextApps[idx] = updatedApp;
    this.writeApplications(nextApps);

    // Keep linked MentorshipPerson aligned
    const people = this.readPeople();
    const pIdx = people.findIndex((p) => p.id === target.personId || p.applicationId === applicationId);
    if (pIdx >= 0) {
      const nextPeople = [...people];
      nextPeople[pIdx] = {
        ...nextPeople[pIdx],
        fullName: anonLabel,
        email: '',
        phone: '',
        studentNumber: undefined,
        linkedInUrl: undefined,
        goals: 'Personal details anonymised under POPIA retention policy.',
        notes: 'Personal details anonymised under POPIA retention policy.',
        anonymised: true,
        anonymisedAt: now,
        updatedAt: now,
      };
      this.writePeople(nextPeople);
    }

    return updatedApp;
  }

  async deleteApplicationRecord(applicationId: string): Promise<void> {
    const apps = this.readApplications();
    const target = apps.find((a) => a.id === applicationId);
    this.writeApplications(apps.filter((a) => a.id !== applicationId));

    if (target) {
      // Remove linked person only if they were never placed into a pairing
      const pairings = this.readPairings();
      const hasPairing = pairings.some(
        (pair) =>
          pair.mentorId === target.personId || pair.menteeIds.includes(target.personId)
      );
      if (!hasPairing) {
        const people = this.readPeople();
        this.writePeople(people.filter((p) => p.id !== target.personId));
      }
    }
  }

  async anonymisePairingAndCheckIns(pairingId: string): Promise<void> {
    const pairings = this.readPairings();
    const idx = pairings.findIndex((p) => p.id === pairingId);
    if (idx === -1) return;

    const pairing = pairings[idx];
    const now = new Date().toISOString();

    const nextPairings = [...pairings];
    nextPairings[idx] = {
      ...pairing,
      notes: 'Pairing notes redacted under POPIA retention policy.',
      updatedAt: now,
    };
    this.writePairings(nextPairings);

    // Redact free-text check-in notes & names while preserving check-in dates, channels, ratings & counts
    const checkIns = this.readCheckIns();
    let ciChanged = false;
    const nextCheckIns = checkIns.map((c) => {
      if (c.pairingId === pairingId) {
        ciChanged = true;
        return {
          ...c,
          loggedBy: 'Anonymised Participant',
          note: 'Check-in note anonymised under POPIA retention policy (count preserved).',
          updatedAt: now,
        };
      }
      return c;
    });
    if (ciChanged) {
      this.writeCheckIns(nextCheckIns);
    }

    // Anonymise participants attached only to ended/archived pairings if not active elsewhere
    const otherActivePairings = nextPairings.filter(
      (p) => p.id !== pairingId && p.status !== 'ended'
    );
    const activeIds = new Set<string>();
    otherActivePairings.forEach((p) => {
      activeIds.add(p.mentorId);
      p.menteeIds.forEach((id) => activeIds.add(id));
    });

    const participantIds = [pairing.mentorId, ...pairing.menteeIds];
    for (const pid of participantIds) {
      if (!activeIds.has(pid)) {
        const exists = this.readPeople().some((p) => p.id === pid && !p.anonymised);
        if (exists) {
          await this.anonymisePersonData(pid);
        }
      }
    }
  }

  async deletePairingAndCheckIns(pairingId: string): Promise<void> {
    const pairings = this.readPairings();
    const nextPairings = pairings.filter((p) => p.id !== pairingId);
    this.writePairings(nextPairings);
    this.syncPersonStatusesFromPairings(nextPairings);

    const checkIns = this.readCheckIns();
    this.writeCheckIns(checkIns.filter((c) => c.pairingId !== pairingId));
  }

  async resetSampleData(): Promise<void> {
    const seed = buildSeedData();
    this.writeSettings(seed.settings);
    this.writePeople(seed.people);
    this.writeApplications(seed.applications);
    this.writePairings(seed.pairings);
    this.writeCheckIns(seed.checkIns);
    this.writeReMatchRequests(seed.reMatchRequests);
    this.writeSurveys(seed.surveys);
  }

  /* =========================================================
     RE-MATCH REQUESTS (CHAIRPERSON & MENTORSHIP LEAD QUEUE)
     ========================================================= */

  subscribeReMatchRequests(
    actor: AuthUser,
    onChange: (requests: ReMatchRequest[]) => void
  ): () => void {
    // Strictly enforced in data layer: only Chairperson & Mentorship Lead see the queue & reasons.
    if (!actor || !isMentorshipEditorRole(actor.role)) {
      onChange([]);
      return () => {};
    }
    const emit = () => {
      const sorted = [...this.readReMatchRequests()].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      onChange(sorted);
    };
    this.reMatchListeners.add(emit);
    emit();
    return () => {
      this.reMatchListeners.delete(emit);
    };
  }

  async submitReMatchRequest(
    actor: AuthUser,
    input: {
      pairingId: string;
      reason: ReMatchReason;
      privateNote?: string;
    }
  ): Promise<ReMatchRequest> {
    const pairing = this.readPairings().find((p) => p.id === input.pairingId);
    if (!pairing) {
      throw new Error('Pairing not found.');
    }
    this.assertCycleWritable(pairing.cycle);

    const settings = this.readSettings();
    let requesterPersonId: string | undefined;
    let requesterRole: ReMatchRequest['requesterRole'];

    if (isParticipantRole(actor.role)) {
      const person = this.resolveActorPerson(actor, settings);
      const belongs =
        person &&
        ((person.role === 'mentor' && pairing.mentorId === person.id) ||
          (person.role === 'mentee' && pairing.menteeIds.includes(person.id)));
      if (!person || !belongs) {
        throw new Error('Access denied: you can only request a re-match for your own pairing.');
      }
      requesterPersonId = person.id;
      requesterRole = actor.role === 'Mentor' ? 'Mentor' : 'Mentee';
    } else if (isMentorshipEditorRole(actor.role)) {
      requesterRole = actor.role === 'Chairperson' ? 'Chairperson' : 'Mentorship Lead';
    } else {
      throw new Error('Access denied: your role cannot request a pairing re-match.');
    }

    const existingOpen = this.readReMatchRequests().find(
      (r) =>
        r.pairingId === pairing.id &&
        r.status !== 'Resolved' &&
        (requesterPersonId
          ? r.requesterPersonId === requesterPersonId
          : r.requesterUid === actor.uid)
    );
    if (existingOpen) {
      throw new Error(
        'An open re-match request has already been logged for this pairing and is with the Mentorship Lead.'
      );
    }

    const now = new Date().toISOString();
    const request: ReMatchRequest = {
      id: generateId('rmreq'),
      cycle: pairing.cycle,
      pairingId: pairing.id,
      requesterUid: actor.uid,
      requesterPersonId,
      requesterName: actor.displayName,
      requesterRole,
      reason: input.reason,
      privateNote: input.privateNote?.trim() || '',
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };

    const existing = this.readReMatchRequests();
    this.writeReMatchRequests([request, ...existing]);
    return request;
  }

  async handleReMatchAction(
    actor: AuthUser,
    requestId: string,
    action: {
      kind: 'pause' | 'end' | 'resolve_with_replacement';
      outcome?: PairingOutcome;
      replacementPairingId?: string;
    }
  ): Promise<ReMatchRequest> {
    if (!actor || !isMentorshipEditorRole(actor.role)) {
      throw new Error(
        'Access denied: only the Chairperson or Mentorship Lead can handle re-match requests.'
      );
    }

    const requests = this.readReMatchRequests();
    const idx = requests.findIndex((r) => r.id === requestId);
    if (idx === -1) {
      throw new Error('Re-match request not found.');
    }

    const target = requests[idx];
    const pairings = this.readPairings();
    const pairingIdx = pairings.findIndex((p) => p.id === target.pairingId);
    const now = new Date().toISOString();
    const today = getTodayIsoDate();

    if (pairingIdx >= 0) {
      const pairing = pairings[pairingIdx];
      this.assertCycleWritable(pairing.cycle);

      const nextPairings = [...pairings];
      if (action.kind === 'pause') {
        nextPairings[pairingIdx] = {
          ...pairing,
          status: 'paused',
          updatedAt: now,
        };
      } else if (action.kind === 'end') {
        nextPairings[pairingIdx] = {
          ...pairing,
          status: 'ended',
          outcome: action.outcome ?? 'ended',
          endDate: pairing.endDate || today,
          updatedAt: now,
        };
      } else if (action.kind === 'resolve_with_replacement') {
        nextPairings[pairingIdx] = {
          ...pairing,
          status: 'ended',
          outcome: 're-matched',
          endDate: pairing.endDate || today,
          replacedByPairingId: action.replacementPairingId ?? pairing.replacedByPairingId,
          updatedAt: now,
        };
      }

      this.writePairings(nextPairings);
      this.syncPersonStatusesFromPairings(nextPairings);
    }

    const nextStatus: ReMatchRequest['status'] =
      action.kind === 'pause' ? 'Paused' : 'Resolved';
    const updatedRequest: ReMatchRequest = {
      ...target,
      status: nextStatus,
      resolutionOutcome:
        action.kind === 'resolve_with_replacement'
          ? 're-matched'
          : action.kind === 'end'
            ? action.outcome ?? 'ended'
            : undefined,
      replacementPairingId: action.replacementPairingId ?? target.replacementPairingId,
      handledByName: actor.displayName,
      handledAt: now,
      updatedAt: now,
    };

    const nextRequests = [...requests];
    nextRequests[idx] = updatedRequest;
    this.writeReMatchRequests(nextRequests);
    return updatedRequest;
  }

  /* =========================================================
     CYCLE PULSE SURVEYS
     ========================================================= */

  subscribeAllSurveys(
    actor: AuthUser,
    onChange: (surveys: MentorshipSurveyResponse[]) => void
  ): () => void {
    // Raw responses & optional quotes strictly restricted to Chairperson & Mentorship Lead
    if (!actor || !isMentorshipEditorRole(actor.role)) {
      onChange([]);
      return () => {};
    }
    const emit = () => onChange(this.readSurveys());
    this.surveyListeners.add(emit);
    emit();
    return () => {
      this.surveyListeners.delete(emit);
    };
  }

  getSurveySummary(cycle: string): MentorshipSurveySummary {
    const matching = this.readSurveys().filter((s) => s.cycle === cycle);
    const count = matching.length;
    if (count === 0) {
      return {
        cycle,
        responseCount: 0,
        averageOverall: 0,
        averageSupport: 0,
        averageCommunication: 0,
        averageGoalsProgress: 0,
        overallAverage: 0,
      };
    }

    const avg = (vals: number[]) =>
      Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    const averageOverall = avg(matching.map((s) => s.ratings.overallSatisfaction));
    const averageSupport = avg(matching.map((s) => s.ratings.mentorSupport));
    const averageCommunication = avg(matching.map((s) => s.ratings.communication));
    const averageGoalsProgress = avg(matching.map((s) => s.ratings.goalsProgress));
    const overallAverage =
      Math.round(
        ((averageOverall + averageSupport + averageCommunication + averageGoalsProgress) / 4) * 10
      ) / 10;

    return {
      cycle,
      responseCount: count,
      averageOverall,
      averageSupport,
      averageCommunication,
      averageGoalsProgress,
      overallAverage,
    };
  }

  async submitOwnSurvey(
    actor: AuthUser,
    input: {
      ratings: MentorshipSurveyRatings;
      quote?: string;
      consentToQuote: boolean;
    }
  ): Promise<MentorshipSurveyResponse> {
    if (!isParticipantRole(actor.role)) {
      throw new Error('Only Mentors and Mentees can submit participant pulse surveys.');
    }
    const settings = this.readSettings();
    const person = this.resolveActorPerson(actor, settings);
    if (!person) {
      throw new Error('Your mentorship participant profile was not found.');
    }
    this.assertCycleWritable(person.cycle);

    const surveys = this.readSurveys();
    const existingIdx = surveys.findIndex(
      (s) => s.cycle === person.cycle && s.responderPersonId === person.id
    );
    const now = new Date().toISOString();
    const cleanQuote = input.quote?.trim() || '';

    const record: MentorshipSurveyResponse = {
      id: existingIdx >= 0 ? surveys[existingIdx].id : generateId('msurv'),
      cycle: person.cycle,
      responderPersonId: person.id,
      responderUid: actor.uid,
      role: person.role,
      ratings: input.ratings,
      quote: cleanQuote || undefined,
      consentToQuote: Boolean(input.consentToQuote && cleanQuote),
      createdAt: existingIdx >= 0 ? surveys[existingIdx].createdAt : now,
      updatedAt: now,
    };

    const next = [...surveys];
    if (existingIdx >= 0) {
      next[existingIdx] = record;
    } else {
      next.unshift(record);
    }
    this.writeSurveys(next);
    return record;
  }

  /* =========================================================
     SCOPED SELF-SERVICE PORTAL METHODS (MIRROR FIRESTORE RULES)
     ========================================================= */

  private resolveActorPerson(actor: AuthUser, settings: MentorshipSettings): MentorshipPerson | null {
    const people = this.readPeople();
    const expectedRole = actor.role === 'Mentor' ? 'mentor' : actor.role === 'Mentee' ? 'mentee' : null;
    if (!expectedRole) return null;

    const normalizedEmail = actor.email.trim().toLowerCase();

    // 1. Prefer explicit linkedPersonId if role matches
    if (actor.linkedPersonId) {
      const byId = people.find(
        (p) => p.id === actor.linkedPersonId && p.role === expectedRole
      );
      if (byId) return byId;
    }

    // 2. Link by email, preferring activeCycle
    const matchingByEmail = people.filter(
      (p) => p.role === expectedRole && p.email.trim().toLowerCase() === normalizedEmail
    );
    if (matchingByEmail.length === 0) return null;

    return (
      matchingByEmail.find((p) => p.cycle === settings.activeCycle) ??
      matchingByEmail[0]
    );
  }

  private resolveActorPairing(
    person: MentorshipPerson | null,
    settings: MentorshipSettings
  ): MentorshipPairing | null {
    if (!person) return null;
    const pairings = this.readPairings().filter(
      (p) =>
        p.cycle === person.cycle &&
        (person.role === 'mentor' ? p.mentorId === person.id : p.menteeIds.includes(person.id))
    );

    if (pairings.length === 0) {
      // Fall back to activeCycle if person exists across cycles
      const activeCyclePairings = this.readPairings().filter(
        (p) =>
          p.cycle === settings.activeCycle &&
          (person.role === 'mentor'
            ? p.mentorId === person.id
            : p.menteeIds.includes(person.id))
      );
      if (activeCyclePairings.length === 0) return null;
      return (
        activeCyclePairings.find((p) => p.status === 'active') ??
        activeCyclePairings.find((p) => p.status === 'paused') ??
        activeCyclePairings[0]
      );
    }

    return (
      pairings.find((p) => p.status === 'active') ??
      pairings.find((p) => p.status === 'paused') ??
      pairings[0]
    );
  }

  getScopedPortalData(actor: AuthUser): ScopedPortalData {
    const settings = this.readSettings();
    const person = this.resolveActorPerson(actor, settings);
    const pairing = this.resolveActorPairing(person, settings);

    const ownReMatchRequests = this.readReMatchRequests()
      .filter(
        (r) =>
          r.requesterUid === actor.uid ||
          (person !== null && r.requesterPersonId === person.id)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const ownSurveys = person
      ? this.readSurveys().filter(
          (s) => s.responderUid === actor.uid || s.responderPersonId === person.id
        )
      : [];

    if (!person || !pairing) {
      return {
        person,
        pairing: null,
        partners: [],
        checkIns: [],
        previousLinkedPairings: [],
        ownReMatchRequests,
        ownSurveys,
        settings,
      };
    }

    const allPeople = this.readPeople();
    const allPairings = this.readPairings();
    const partnerIds =
      person.role === 'mentor' ? pairing.menteeIds : [pairing.mentorId];

    // Expose only safe partner contact fields for their own pairing (no committee notes)
    const partners: ScopedPortalPartner[] = allPeople
      .filter((p) => partnerIds.includes(p.id))
      .map((p) => ({
        id: p.id,
        fullName: p.fullName,
        role: p.role,
        email: p.email,
        phone: p.phone,
        yearOfStudy: p.yearOfStudy,
        fieldDiscipline: p.fieldDiscipline,
        availability: p.availability,
      }));

    // Follow replacement chain (only for pairings this participant belonged to)
    const previousLinkedPairings: MentorshipPairing[] = [];
    const seenIds = new Set<string>([pairing.id]);
    let cursor: MentorshipPairing | undefined = pairing;
    while (cursor?.replacesPairingId && !seenIds.has(cursor.replacesPairingId)) {
      const prev = allPairings.find((p) => p.id === cursor?.replacesPairingId);
      if (!prev) break;
      const actorWasMember =
        (person.role === 'mentor' && prev.mentorId === person.id) ||
        (person.role === 'mentee' && prev.menteeIds.includes(person.id));
      if (!actorWasMember) break;
      previousLinkedPairings.push(prev);
      seenIds.add(prev.id);
      cursor = prev;
    }

    const scopedPairingIds = new Set([
      pairing.id,
      ...previousLinkedPairings.map((p) => p.id),
    ]);

    const checkIns = this.readCheckIns()
      .filter((c) => scopedPairingIds.has(c.pairingId))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      person,
      pairing,
      partners,
      checkIns,
      previousLinkedPairings,
      ownReMatchRequests,
      ownSurveys,
      settings,
    };
  }

  subscribeScopedPortalData(
    actor: AuthUser,
    onChange: (data: ScopedPortalData) => void
  ): () => void {
    const emit = () => onChange(this.getScopedPortalData(actor));
    emit();

    const unsubPeople = this.subscribePeople(() => emit());
    const unsubPairings = this.subscribePairings(() => emit());
    const unsubCheckIns = this.subscribeCheckIns(() => emit());
    const unsubSettings = this.subscribeSettings(() => emit());
    const onSubEvent = () => emit();
    this.reMatchListeners.add(onSubEvent);
    this.surveyListeners.add(onSubEvent);

    return () => {
      unsubPeople();
      unsubPairings();
      unsubCheckIns();
      unsubSettings();
      this.reMatchListeners.delete(onSubEvent);
      this.surveyListeners.delete(onSubEvent);
    };
  }

  async createScopedCheckIn(
    actor: AuthUser,
    input: {
      date: string;
      channel: CheckInChannel;
      rating: 1 | 2 | 3 | 4 | 5;
      note: string;
      issueFlagged: boolean;
      nextCheckInDate: string;
    }
  ): Promise<MentorshipCheckIn> {
    const settings = this.readSettings();
    const person = this.resolveActorPerson(actor, settings);
    const pairing = this.resolveActorPairing(person, settings);

    if (!person || !pairing) {
      throw new Error('Access denied: no active mentorship pairing found for your account.');
    }

    const isMemberOfPairing =
      (person.role === 'mentor' && pairing.mentorId === person.id) ||
      (person.role === 'mentee' && pairing.menteeIds.includes(person.id));

    if (!isMemberOfPairing) {
      throw new Error('Access denied: you can only log check-ins for your own pairing.');
    }

    if (!input.date) {
      throw new Error('Check-in date is required.');
    }
    if (!input.note.trim()) {
      throw new Error('Please add a short note for this check-in.');
    }

    return this.createCheckIn({
      pairingId: pairing.id,
      date: input.date,
      loggedBy: person.fullName,
      loggedByUid: actor.uid,
      loggedByRole: actor.role,
      channel: input.channel,
      rating: input.rating,
      note: input.note.trim(),
      issueFlagged: input.issueFlagged,
      nextCheckInDate: input.nextCheckInDate,
    });
  }

  async updateOwnProfile(
    actor: AuthUser,
    updates: OwnProfileUpdateInput
  ): Promise<MentorshipPerson> {
    const settings = this.readSettings();
    const person = this.resolveActorPerson(actor, settings);
    if (!person) {
      throw new Error('Access denied: your mentorship profile record was not found.');
    }
    if (!updates.fullName.trim()) {
      throw new Error('Full name cannot be empty.');
    }
    if (!updates.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email.trim())) {
      throw new Error('Please provide a valid email address.');
    }

    return this.updatePerson(person.id, {
      fullName: updates.fullName.trim(),
      email: updates.email.trim().toLowerCase(),
      phone: updates.phone.trim(),
      interests: updates.interests,
      availability: updates.availability.trim(),
      goals: updates.goals.trim(),
    });
  }
}

export const mentorshipRepository: MentorshipRepository =
  new LocalStorageMentorshipRepository();
