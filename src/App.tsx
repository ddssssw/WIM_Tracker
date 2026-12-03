import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AppRoute, AppShell, PreviewRoleOption } from './components/AppShell';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ContactLogDrawer } from './components/ContactLogDrawer';
import { CsvImportModal } from './components/CsvImportModal';
import { SponsorFormModal } from './components/SponsorFormModal';
import { SortDirection, SortField } from './components/SponsorTable';
import { DocumentPreviewModal } from './components/documents/DocumentPreviewModal';
import { DocumentUploadModal } from './components/documents/DocumentUploadModal';
import { FloatingFeedbackWidget } from './components/feedback/FloatingFeedbackWidget';
import { OnboardingChecklistModal } from './components/help/OnboardingChecklistModal';
import { ApplicationDetailDrawer } from './components/mentorship/ApplicationDetailDrawer';
import { CheckInFormModal } from './components/mentorship/CheckInFormModal';
import { CodeOfConductModal } from './components/mentorship/CodeOfConductModal';
import { InviteParticipantModal } from './components/mentorship/InviteParticipantModal';
import { MentorshipApplicationModal } from './components/mentorship/MentorshipApplicationModal';
import { MentorshipCsvImportModal } from './components/mentorship/MentorshipCsvImportModal';
import { MentorshipImpactReportModal } from './components/mentorship/MentorshipImpactReportModal';
import { PairingFormModal } from './components/mentorship/PairingFormModal';
import { PersonDetailDrawer } from './components/mentorship/PersonDetailDrawer';
import { PersonFormModal } from './components/mentorship/PersonFormModal';
import { ReMatchRequestModal } from './components/mentorship/ReMatchRequestModal';
import { EmailPreviewModal } from './components/notifications/EmailPreviewModal';
import { ConsentGateScreen } from './components/privacy/ConsentGateScreen';
import { MyDataPrivacyView } from './components/privacy/MyDataPrivacyView';
import { BulkReportsModal } from './components/reports/BulkReportsModal';
import { SponsorReportModal } from './components/reports/SponsorReportModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { DiaryPage } from './pages/DiaryPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { EventsPage } from './pages/EventsPage';
import { FeedbackInboxPage } from './pages/FeedbackInboxPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { HelpPage } from './pages/HelpPage';
import { NotificationSettingsPage } from './pages/NotificationSettingsPage';
import { PrivacyNoticePage } from './pages/PrivacyNoticePage';
import { RenewalsPage } from './pages/RenewalsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SponsorsPage } from './pages/SponsorsPage';
import { MentorshipApplicationsPage } from './pages/mentorship/MentorshipApplicationsPage';
import { MentorshipCheckInsPage } from './pages/mentorship/MentorshipCheckInsPage';
import { MentorshipOverviewPage } from './pages/mentorship/MentorshipOverviewPage';
import { MentorshipPairingsPage } from './pages/mentorship/MentorshipPairingsPage';
import { MentorshipPeoplePage } from './pages/mentorship/MentorshipPeoplePage';
import { PublicApplicationPage } from './pages/mentorship/PublicApplicationPage';
import { MentorshipPortalWorkspace } from './pages/portal/MentorshipPortalWorkspace';
import { PrivacyRequestsPage } from './pages/privacy/PrivacyRequestsPage';
import { RetentionReviewPage } from './pages/privacy/RetentionReviewPage';
import { diaryRepository } from './services/diaryRepository';
import { documentRepository } from './services/documentRepository';
import { EventTargetsMap, eventTargetRepository } from './services/eventTargetRepository';
import { feedbackService } from './services/feedbackService';
import { helpService } from './services/helpService';
import {
  DEFAULT_CODE_OF_CONDUCT_TEXT,
  mentorshipRepository,
} from './services/mentorshipRepository';
import { mentorshipReportService } from './services/mentorshipReportService';
import { notificationService } from './services/notificationService';
import {
  DEFAULT_RETENTION_SETTINGS,
  privacyRepository,
} from './services/privacyRepository';
import { reportRepository } from './services/reportRepository';
import { sponsorRepository } from './services/sponsorRepository';
import { AuthUser, isParticipantRole } from './types/auth';
import { DiaryEntry, DiaryEntryInput } from './types/diary';
import { DocumentType, SponsorDocument } from './types/document';
import { FeedbackSubmission } from './types/helpFeedback';
import {
  ApplicationReviewerChecklist,
  DEFAULT_MENTORSHIP_CYCLES,
  MentorshipApplication,
  MentorshipApplicationStatus,
  MentorshipCheckIn,
  MentorshipCheckInInput,
  MentorshipPairing,
  MentorshipPairingInput,
  MentorshipPerson,
  MentorshipPersonInput,
  MentorshipRole,
  MentorshipSettings,
  MentorshipSurveyResponse,
  PairingOutcome,
  ReMatchReason,
  ReMatchRequest,
} from './types/mentorship';
import { AppNotification, EmailDispatchPreview } from './types/notification';
import {
  DataSubjectRequest,
  PiiRevealAuditEntry,
  PrivacyNoticeConfig,
  RetentionSettings,
  UserConsentRecord,
} from './types/privacy';
import { ReportStatus, SponsorImpactReport } from './types/report';
import {
  ContactChannel,
  SPONSOR_STATUSES,
  Sponsor,
  SponsorInput,
  SponsorStatus,
} from './types/sponsor';
import {
  downloadCsvFile,
  exportSponsorsToCsv,
  generateCsvTemplate,
} from './utils/csv';
import { getFollowUpUrgency, getTodayIsoDate } from './utils/formatters';
import { formatPairingLabel, getPairingOverdueStatus } from './utils/mentorship';
import {
  exportApplicationsToCsv,
  exportPairingsToCsv,
  exportPeopleToCsv,
  generatePairingsCsvTemplate,
  generatePeopleCsvTemplate,
} from './utils/mentorshipCsv';
import { getEffectivePathname, navigateToPath } from './utils/navigation';
import { getPermissionsForUser } from './utils/permissions';
import { isRequestOverdue } from './utils/privacy';
import { getDueRenewalsCount, renderRenewalEmail } from './utils/renewals';

const COMMITTEE_PATH_TO_ROUTE: Record<string, AppRoute> = {
  '/dashboard': 'dashboard',
  '/diary': 'diary',
  '/sponsors': 'sponsors',
  '/followups': 'followups',
  '/events': 'events',
  '/documents': 'documents',
  '/renewals': 'renewals',
  '/mentorship/overview': 'mentorship-overview',
  '/mentorship/applications': 'mentorship-applications',
  '/mentorship/people': 'mentorship-people',
  '/mentorship/pairings': 'mentorship-pairings',
  '/mentorship/checkins': 'mentorship-checkins',
  '/my-privacy': 'my-privacy',
  '/privacy-requests': 'privacy-requests',
  '/retention-review': 'retention-review',
  '/notification-settings': 'notification-settings',
  '/help': 'help',
  '/feedback': 'feedback',
  '/settings': 'settings',
};

const COMMITTEE_ROUTE_TO_PATH: Record<AppRoute, string> = {
  dashboard: '/dashboard',
  diary: '/diary',
  sponsors: '/sponsors',
  followups: '/followups',
  events: '/events',
  documents: '/documents',
  renewals: '/renewals',
  'mentorship-overview': '/mentorship/overview',
  'mentorship-applications': '/mentorship/applications',
  'mentorship-people': '/mentorship/people',
  'mentorship-pairings': '/mentorship/pairings',
  'mentorship-checkins': '/mentorship/checkins',
  'my-privacy': '/my-privacy',
  'privacy-requests': '/privacy-requests',
  'retention-review': '/retention-review',
  'notification-settings': '/notification-settings',
  help: '/help',
  feedback: '/feedback',
  settings: '/settings',
};

function isAllowedCommitteeRoute(
  route: AppRoute,
  canAccessSponsorshipPages: boolean,
  canViewFollowUps: boolean,
  canManagePrivacyGovernance: boolean,
  canManageFeedbackInbox: boolean
): boolean {
  if (route === 'my-privacy' || route === 'notification-settings' || route === 'help') {
    return true;
  }
  if (route === 'feedback') {
    return canManageFeedbackInbox;
  }
  if (route === 'privacy-requests' || route === 'retention-review') {
    return canManagePrivacyGovernance;
  }
  if (!canAccessSponsorshipPages && !route.startsWith('mentorship-')) {
    return false;
  }
  if (!canViewFollowUps && route === 'followups') {
    return false;
  }
  return true;
}

function getFallbackCommitteeRoute(canAccessSponsorshipPages: boolean): AppRoute {
  return canAccessSponsorshipPages ? 'dashboard' : 'mentorship-overview';
}

function resolveInitialCommitteeRoute(
  canAccessSponsorshipPages: boolean,
  canViewFollowUps: boolean,
  canManagePrivacyGovernance: boolean,
  canManageFeedbackInbox: boolean
): AppRoute {
  const path = getEffectivePathname();
  const matched = COMMITTEE_PATH_TO_ROUTE[path];
  if (matched) {
    if (
      !isAllowedCommitteeRoute(
        matched,
        canAccessSponsorshipPages,
        canViewFollowUps,
        canManagePrivacyGovernance,
        canManageFeedbackInbox
      )
    ) {
      const fallback = getFallbackCommitteeRoute(canAccessSponsorshipPages);
      window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[fallback]);
      return fallback;
    }
    const targetPath = COMMITTEE_ROUTE_TO_PATH[matched];
    if (window.location.hash.startsWith('#/') || window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }
    return matched;
  }
  const fallback = getFallbackCommitteeRoute(canAccessSponsorshipPages);
  const fallbackPath = COMMITTEE_ROUTE_TO_PATH[fallback];
  if (window.location.pathname !== fallbackPath || window.location.hash.startsWith('#/')) {
    window.history.replaceState({}, '', fallbackPath);
  }
  return fallback;
}

function CommitteeWorkspace({
  previewRole,
  onChangePreviewRole,
  privacyNotice,
  ownConsent,
  onOpenPrivacyNotice,
}: {
  previewRole: PreviewRoleOption;
  onChangePreviewRole: (role: PreviewRoleOption) => void;
  privacyNotice: PrivacyNoticeConfig;
  ownConsent: UserConsentRecord | null;
  onOpenPrivacyNotice: () => void;
}) {
  const {
    user,
    committeeMembers,
    createMentorshipInvite,
    listMentorshipInvites,
    listRegisteredParticipantEmails,
    signOut,
  } = useAuth();

  const initialCanAccessSponsorship =
    user?.role !== 'Mentorship Lead' && previewRole !== 'Mentorship Lead';
  const initialCanViewFollowUps = user?.role === 'Chairperson' && previewRole === 'none';
  const initialCanManagePrivacy = user?.role === 'Chairperson' && previewRole === 'none';
  const initialCanManageFeedback = user?.role === 'Chairperson' && previewRole === 'none';
  const [activeRoute, setActiveRoute] = useState<AppRoute>(() =>
    resolveInitialCommitteeRoute(
      initialCanAccessSponsorship,
      initialCanViewFollowUps,
      initialCanManagePrivacy,
      initialCanManageFeedback
    )
  );
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [eventTargets, setEventTargets] = useState<EventTargetsMap>({});
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  // POPIA & Privacy state
  const [retentionSettings, setRetentionSettings] = useState<RetentionSettings>(
    DEFAULT_RETENTION_SETTINGS
  );
  const [ownPrivacyRequests, setOwnPrivacyRequests] = useState<DataSubjectRequest[]>([]);
  const [allPrivacyRequests, setAllPrivacyRequests] = useState<DataSubjectRequest[]>([]);
  const [piiAuditLogs, setPiiAuditLogs] = useState<PiiRevealAuditEntry[]>([]);
  const [revealedSponsorIds, setRevealedSponsorIds] = useState<Set<string>>(() => new Set());
  const [revealedPersonIds, setRevealedPersonIds] = useState<Set<string>>(() => new Set());
  const [revealedApplicationIds, setRevealedApplicationIds] = useState<Set<string>>(
    () => new Set()
  );

  // Mentorship state
  const [mentorshipPeople, setMentorshipPeople] = useState<MentorshipPerson[]>([]);
  const [mentorshipApplications, setMentorshipApplications] = useState<MentorshipApplication[]>([]);
  const [mentorshipPairings, setMentorshipPairings] = useState<MentorshipPairing[]>([]);
  const [mentorshipCheckIns, setMentorshipCheckIns] = useState<MentorshipCheckIn[]>([]);
  const [reMatchRequests, setReMatchRequests] = useState<ReMatchRequest[]>([]);
  const [mentorshipSurveys, setMentorshipSurveys] = useState<MentorshipSurveyResponse[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackSubmission[]>([]);
  const [helpTick, setHelpTick] = useState(0);
  const [mentorshipSettings, setMentorshipSettings] = useState<MentorshipSettings>({
    cycles: [...DEFAULT_MENTORSHIP_CYCLES],
    activeCycle: DEFAULT_MENTORSHIP_CYCLES[0],
    archivedCycles: ['2024/25'],
    maxMenteesPerMentor: 2,
    overdueDaysThreshold: 30,
    eligibility: {
      minStudentMentorYear: 3,
      minIndustryMentorYearsExperience: 2,
      minCheckInsPerTerm: 2,
    },
    codeOfConduct: {
      version: 'v1.0 (2026/27)',
      text: DEFAULT_CODE_OF_CONDUCT_TEXT,
      updatedAt: '2026-02-01T09:00:00.000Z',
      updatedBy: 'WIM Chairperson (Sample)',
    },
  });
  const [registeredEmails, setRegisteredEmails] = useState<string[]>([]);
  const [pendingInvitePersonIds, setPendingInvitePersonIds] = useState<string[]>([]);
  const [invitingPerson, setInvitingPerson] = useState<MentorshipPerson | null>(null);

  // Search & Filters for Sponsors view
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SponsorStatus | 'All'>('All');
  const [eventFilter, setEventFilter] = useState<string>('All');
  const [ownerFilter, setOwnerFilter] = useState<string>('All');

  // Sorting
  const [sortField, setSortField] = useState<SortField>('nextFollowUpDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Sponsor Modals & Drawers
  const [formOpen, setFormOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState<Sponsor | null>(null);
  const [activeLogSponsorId, setActiveLogSponsorId] = useState<string | null>(null);
  const [deletingSponsor, setDeletingSponsor] = useState<Sponsor | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  // Mentorship Modals, Drawers & Cross-page Pre-filters
  const [peopleInitialRole, setPeopleInitialRole] = useState<MentorshipRole | 'All'>('All');
  const [checkInsInitialPairingId, setCheckInsInitialPairingId] = useState<string>('All');
  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<MentorshipPerson | null>(null);
  const [activePersonDrawerId, setActivePersonDrawerId] = useState<string | null>(null);
  const [activeApplicationDrawerId, setActiveApplicationDrawerId] = useState<string | null>(null);
  const [codeOfConductModalOpen, setCodeOfConductModalOpen] = useState(false);
  const [deletingPerson, setDeletingPerson] = useState<MentorshipPerson | null>(null);

  const [pairingFormOpen, setPairingFormOpen] = useState(false);
  const [editingPairing, setEditingPairing] = useState<MentorshipPairing | null>(null);
  const [prefillMatch, setPrefillMatch] = useState<{
    mentorId?: string;
    menteeId?: string;
    replacesPairingId?: string;
    replacesLabel?: string;
  } | null>(null);
  const [reMatchingFrom, setReMatchingFrom] = useState<{
    pairingId: string;
    label: string;
    menteeId?: string;
  } | null>(null);
  const [deletingPairing, setDeletingPairing] = useState<MentorshipPairing | null>(null);
  const [reMatchTargetPairing, setReMatchTargetPairing] = useState<MentorshipPairing | null>(null);
  const [impactReportOpen, setImpactReportOpen] = useState(false);

  const [checkInFormOpen, setCheckInFormOpen] = useState(false);
  const [editingCheckIn, setEditingCheckIn] = useState<MentorshipCheckIn | null>(null);
  const [defaultCheckInPairingId, setDefaultCheckInPairingId] = useState<string | undefined>(
    undefined
  );
  const [deletingCheckIn, setDeletingCheckIn] = useState<MentorshipCheckIn | null>(null);

  const [mentorshipCsvModal, setMentorshipCsvModal] = useState<{
    open: boolean;
    kind: 'people' | 'pairings';
  }>({ open: false, kind: 'people' });
  const [publicFormOpen, setPublicFormOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState<boolean>(() =>
    user && !isParticipantRole(user.role) ? helpService.shouldAutoShowOnboarding(user) : false
  );

  // Documents, Reports, Renewals & Notifications state
  const [documents, setDocuments] = useState<SponsorDocument[]>([]);
  const [reports, setReports] = useState<SponsorImpactReport[]>([]);
  const [notifTick, setNotifTick] = useState(0);
  const [docUploadState, setDocUploadState] = useState<{
    open: boolean;
    sponsor?: Sponsor | null;
    docType?: DocumentType;
    reuploadDoc?: SponsorDocument | null;
  }>({ open: false });
  const [previewingDoc, setPreviewingDoc] = useState<SponsorDocument | null>(null);
  const [reportingSponsor, setReportingSponsor] = useState<Sponsor | null>(null);
  const [bulkReportsOpen, setBulkReportsOpen] = useState(false);
  const [emailPreview, setEmailPreview] = useState<EmailDispatchPreview | null>(null);
  const [newCycleRenewalPrompt, setNewCycleRenewalPrompt] = useState<{
    cycle: string;
    count: number;
  } | null>(null);

  const isRealChairperson = user?.role === 'Chairperson';
  const effectiveUser = useMemo(() => {
    if (!user) return null;
    if (isRealChairperson && previewRole !== 'none') {
      return { ...user, role: previewRole };
    }
    return user;
  }, [user, isRealChairperson, previewRole]);

  const permissions = useMemo(
    () => getPermissionsForUser(effectiveUser),
    [effectiveUser]
  );

  const refreshInviteMetadata = () => {
    void Promise.all([listRegisteredParticipantEmails(), listMentorshipInvites()]).then(
      ([emails, invites]) => {
        setRegisteredEmails(emails);
        setPendingInvitePersonIds(
          invites.filter((i) => !i.usedAt).map((i) => i.personId)
        );
      }
    );
  };

  useEffect(() => {
    if (!user) return;
    const isRealMentorshipOnly = user.role === 'Mentorship Lead';

    let unsubSponsors = () => {};
    let unsubDiary = () => {};
    let unsubTargets = () => {};

    if (!isRealMentorshipOnly) {
      setLoading(true);
      unsubSponsors = sponsorRepository.subscribe(
        (data) => {
          setSponsors(data);
          setLoading(false);
        },
        (err) => {
          setErrorMessage(err.message);
          setLoading(false);
        }
      );

      unsubDiary = diaryRepository.subscribe(
        (entries) => setDiaryEntries(entries),
        (err) => setErrorMessage(err.message)
      );

      unsubTargets = eventTargetRepository.subscribe((targets) => {
        setEventTargets(targets);
      });
    } else {
      setLoading(false);
    }

    const unsubPeople = mentorshipRepository.subscribePeople(setMentorshipPeople);
    const unsubApplications = mentorshipRepository.subscribeApplications(
      user,
      setMentorshipApplications
    );
    const unsubPairings = mentorshipRepository.subscribePairings(setMentorshipPairings);
    const unsubCheckIns = mentorshipRepository.subscribeCheckIns(setMentorshipCheckIns);
    const unsubMentorshipSettings = mentorshipRepository.subscribeSettings(setMentorshipSettings);

    const unsubRetention = privacyRepository.subscribeRetentionSettings(setRetentionSettings);
    const unsubOwnRequests = privacyRepository.subscribeOwnRequests(user, setOwnPrivacyRequests);
    const unsubAllRequests =
      user.role === 'Chairperson'
        ? privacyRepository.subscribeAllRequests(user, setAllPrivacyRequests)
        : () => {};
    const unsubAuditLogs =
      user.role === 'Chairperson'
        ? privacyRepository.subscribePiiAuditLogs(user, setPiiAuditLogs)
        : () => {};

    return () => {
      unsubSponsors();
      unsubDiary();
      unsubTargets();
      unsubPeople();
      unsubApplications();
      unsubPairings();
      unsubCheckIns();
      unsubMentorshipSettings();
      unsubRetention();
      unsubOwnRequests();
      unsubAllRequests();
      unsubAuditLogs();
    };
  }, [user]);

  useEffect(() => {
    const actor = effectiveUser ?? user;
    if (!actor || !permissions.canAccessSponsorshipPages) {
      setDocuments([]);
      setReports([]);
      return;
    }
    const unsubDocs = documentRepository.subscribeDocuments(actor, sponsors, setDocuments);
    const unsubReports = reportRepository.subscribeReports(actor, sponsors, setReports);
    return () => {
      unsubDocs();
      unsubReports();
    };
  }, [effectiveUser, user, permissions.canAccessSponsorshipPages, sponsors]);

  useEffect(() => {
    const actor = effectiveUser ?? user;
    if (!actor) return;
    const unsubReMatch = mentorshipRepository.subscribeReMatchRequests(actor, setReMatchRequests);
    const unsubSurveys = mentorshipRepository.subscribeAllSurveys(actor, setMentorshipSurveys);
    const unsubFeedback = feedbackService.subscribeAll(actor, setFeedbackItems);
    return () => {
      unsubReMatch();
      unsubSurveys();
      unsubFeedback();
    };
  }, [effectiveUser, user]);

  useEffect(() => {
    const unsubNotif = notificationService.subscribe(() => setNotifTick((t) => t + 1));
    const unsubHelp = helpService.subscribe(() => setHelpTick((t) => t + 1));
    const unsubReport = mentorshipReportService.subscribe(() => setNotifTick((t) => t + 1));
    return () => {
      unsubNotif();
      unsubHelp();
      unsubReport();
    };
  }, []);

  useEffect(() => {
    if (!permissions.canManageMentorship) {
      setRegisteredEmails([]);
      setPendingInvitePersonIds([]);
      return;
    }
    refreshInviteMetadata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissions.canManageMentorship, mentorshipPeople.length]);

  useEffect(() => {
    if (
      !isAllowedCommitteeRoute(
        activeRoute,
        permissions.canAccessSponsorshipPages,
        permissions.canViewFollowUps,
        permissions.canManagePrivacyRequests,
        permissions.canManageFeedbackInbox
      )
    ) {
      const fallback = getFallbackCommitteeRoute(permissions.canAccessSponsorshipPages);
      setActiveRoute(fallback);
      window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[fallback]);
    }
  }, [
    permissions.canAccessSponsorshipPages,
    permissions.canViewFollowUps,
    permissions.canManagePrivacyRequests,
    permissions.canManageFeedbackInbox,
    activeRoute,
  ]);

  useEffect(() => {
    const syncPath = () => {
      const path = getEffectivePathname();
      if (path === '/privacy') return;
      const matched = COMMITTEE_PATH_TO_ROUTE[path];
      if (matched) {
        if (
          !isAllowedCommitteeRoute(
            matched,
            permissions.canAccessSponsorshipPages,
            permissions.canViewFollowUps,
            permissions.canManagePrivacyRequests,
            permissions.canManageFeedbackInbox
          )
        ) {
          const fallback = getFallbackCommitteeRoute(permissions.canAccessSponsorshipPages);
          setActiveRoute(fallback);
          window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[fallback]);
          return;
        }
        if (window.location.hash.startsWith('#/')) {
          window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[matched]);
        }
        setActiveRoute(matched);
      } else {
        window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[activeRoute]);
      }
    };
    window.addEventListener('hashchange', syncPath);
    window.addEventListener('popstate', syncPath);
    return () => {
      window.removeEventListener('hashchange', syncPath);
      window.removeEventListener('popstate', syncPath);
    };
  }, [
    activeRoute,
    permissions.canAccessSponsorshipPages,
    permissions.canViewFollowUps,
    permissions.canManagePrivacyRequests,
    permissions.canManageFeedbackInbox,
  ]);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(''), 5000);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  const activeLogSponsor = useMemo(
    () => sponsors.find((s) => s.id === activeLogSponsorId) ?? null,
    [sponsors, activeLogSponsorId]
  );

  const activePersonDrawer = useMemo(
    () => mentorshipPeople.find((p) => p.id === activePersonDrawerId) ?? null,
    [mentorshipPeople, activePersonDrawerId]
  );

  const activeApplicationDrawer = useMemo(
    () => mentorshipApplications.find((a) => a.id === activeApplicationDrawerId) ?? null,
    [mentorshipApplications, activeApplicationDrawerId]
  );

  const activeApplicationLinkedPerson = useMemo(() => {
    if (!activeApplicationDrawer) return null;
    return (
      mentorshipPeople.find((p) => p.id === activeApplicationDrawer.personId) ??
      mentorshipPeople.find(
        (p) =>
          p.cycle === activeApplicationDrawer.cycle &&
          p.role === activeApplicationDrawer.role &&
          p.email.trim().toLowerCase() ===
            activeApplicationDrawer.email.trim().toLowerCase()
      ) ??
      null
    );
  }, [activeApplicationDrawer, mentorshipPeople]);

  const pendingApplicationCount = useMemo(
    () =>
      mentorshipApplications.filter(
        (a) =>
          a.cycle === mentorshipSettings.activeCycle &&
          (a.status === 'Applied' ||
            a.status === 'Under review' ||
            a.status === 'Interview needed')
      ).length,
    [mentorshipApplications, mentorshipSettings.activeCycle]
  );

  const distinctEvents = useMemo(() => {
    const set = new Set<string>();
    for (const s of sponsors) {
      if (s.eventPurpose.trim()) {
        set.add(s.eventPurpose.trim());
      }
    }
    for (const ev of Object.keys(eventTargets)) {
      if (ev.trim()) {
        set.add(ev.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sponsors, eventTargets]);

  const distinctOwners = useMemo(() => {
    const set = new Set<string>();
    for (const s of sponsors) {
      if (s.assignedToName?.trim()) {
        set.add(s.assignedToName.trim());
      }
    }
    for (const m of committeeMembers) {
      if (m.displayName.trim()) {
        set.add(m.displayName.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sponsors, committeeMembers]);

  const dueFollowUpCount = useMemo(() => {
    const today = getTodayIsoDate();
    return sponsors.filter((s) => {
      const urgency = getFollowUpUrgency(s.nextFollowUpDate, today);
      return urgency === 'overdue' || urgency === 'due_today';
    }).length;
  }, [sponsors]);

  const openTaskCount = useMemo(
    () => diaryEntries.filter((d) => d.category === 'To-do' && !d.completed).length,
    [diaryEntries]
  );

  const overdueMentorshipCheckInCount = useMemo(() => {
    const today = getTodayIsoDate();
    return mentorshipPairings.filter(
      (p) =>
        p.cycle === mentorshipSettings.activeCycle &&
        p.status === 'active' &&
        getPairingOverdueStatus(
          p,
          mentorshipCheckIns,
          mentorshipSettings.overdueDaysThreshold,
          today
        ).isOverdue
    ).length;
  }, [
    mentorshipPairings,
    mentorshipCheckIns,
    mentorshipSettings.activeCycle,
    mentorshipSettings.overdueDaysThreshold,
  ]);

  const openPrivacyRequestCount = useMemo(
    () =>
      allPrivacyRequests.filter(
        (r) => r.status === 'Open' || r.status === 'In progress' || isRequestOverdue(r)
      ).length,
    [allPrivacyRequests]
  );

  const retentionCandidates = useMemo(() => {
    if (!user || !permissions.canManageRetention) return [];
    return privacyRepository.computeRetentionCandidates(user, sponsors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    permissions.canManageRetention,
    sponsors,
    mentorshipPeople,
    mentorshipApplications,
    mentorshipPairings,
    mentorshipSettings,
    retentionSettings,
  ]);

  const missingDocumentIssues = useMemo(() => {
    if (!permissions.canViewDocuments) return [];
    return documentRepository.computeMissingDocuments(sponsors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissions.canViewDocuments, sponsors, documents]);

  const roleFilteredMissingDocsCount = useMemo(() => {
    const role = effectiveUser?.role;
    if (role === 'Treasurer') {
      return missingDocumentIssues.filter((m) => m.missingInvoice).length;
    }
    if (role === 'Sponsorship Officer') {
      return missingDocumentIssues.filter((m) => m.missingMou).length;
    }
    return missingDocumentIssues.length;
  }, [missingDocumentIssues, effectiveUser?.role]);

  const renewalsDueCount = useMemo(() => {
    if (!permissions.canViewRenewals) return 0;
    return getDueRenewalsCount(sponsors);
  }, [permissions.canViewRenewals, sponsors]);

  const reportsOutstandingCount = useMemo(() => {
    if (!permissions.canViewSponsorReports) return 0;
    return reportRepository.getReportsOutstandingCount(sponsors, mentorshipSettings.activeCycle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissions.canViewSponsorReports, sponsors, mentorshipSettings.activeCycle, reports]);

  const activeLogSponsorDocuments = useMemo(() => {
    if (!activeLogSponsor) return [];
    return documents.filter((d) => d.sponsorId === activeLogSponsor.id);
  }, [documents, activeLogSponsor]);

  const activeLogSponsorReportStatus: ReportStatus = useMemo(() => {
    if (!activeLogSponsor) return 'Not started';
    return (
      reports.find(
        (r) => r.sponsorId === activeLogSponsor.id && r.cycle === mentorshipSettings.activeCycle
      )?.status ?? 'Not started'
    );
  }, [reports, activeLogSponsor, mentorshipSettings.activeCycle]);

  const openFeedbackCount = useMemo(
    () =>
      permissions.canManageFeedbackInbox
        ? feedbackItems.filter((item) => item.status === 'New').length
        : 0,
    [permissions.canManageFeedbackInbox, feedbackItems]
  );

  const mentorshipSurveySummary = useMemo(() => {
    void mentorshipSurveys;
    return mentorshipRepository.getSurveySummary(mentorshipSettings.activeCycle);
  }, [mentorshipSurveys, mentorshipSettings.activeCycle]);

  const committeeNotifications = useMemo(() => {
    const actor = effectiveUser ?? user;
    if (!actor) return [];
    return notificationService.getNotificationsForCommitteeUser(actor, {
      sponsors,
      applications: mentorshipApplications,
      pairings: mentorshipPairings,
      checkIns: mentorshipCheckIns,
      reMatchRequests,
      openFeedbackCount,
      mentorshipSettings,
      privacyRequests: allPrivacyRequests,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    effectiveUser,
    user,
    sponsors,
    mentorshipApplications,
    mentorshipPairings,
    mentorshipCheckIns,
    reMatchRequests,
    openFeedbackCount,
    mentorshipSettings,
    allPrivacyRequests,
    documents,
    reports,
    notifTick,
  ]);

  const notificationReadIds = useMemo(() => {
    const actor = effectiveUser ?? user;
    if (!actor) return new Set<string>();
    return notificationService.getReadIds(actor.uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUser, user, notifTick]);

  const effectiveSortField: SortField =
    !permissions.canViewFollowUps && sortField === 'nextFollowUpDate' ? 'companyName' : sortField;

  const filteredSponsors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const currentUserName = user?.displayName.trim().toLowerCase() ?? '';

    const matches = sponsors.filter((sponsor) => {
      if (query) {
        const extraText = (sponsor.additionalContacts ?? [])
          .map((c) => `${c.name} ${c.email ?? ''} ${c.role ?? ''}`)
          .join(' ');
        const haystack = [
          sponsor.companyName,
          sponsor.contactPerson,
          sponsor.email,
          sponsor.eventPurpose,
          sponsor.assignedToName ?? '',
          sponsor.deliverables ?? '',
          sponsor.notes,
          extraText,
        ]
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(query)) {
          return false;
        }
      }

      if (statusFilter !== 'All' && sponsor.status !== statusFilter) {
        return false;
      }

      if (eventFilter !== 'All' && sponsor.eventPurpose.trim() !== eventFilter) {
        return false;
      }

      if (ownerFilter === '__mine__') {
        const matchesUid = sponsor.assignedToUid && sponsor.assignedToUid === user?.uid;
        const matchesName =
          sponsor.assignedToName?.trim().toLowerCase() === currentUserName;
        if (!matchesUid && !matchesName) return false;
      } else if (ownerFilter === '__unassigned__') {
        if (sponsor.assignedToName?.trim()) return false;
      } else if (ownerFilter !== 'All') {
        if ((sponsor.assignedToName?.trim() || '') !== ownerFilter) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      let cmp = 0;
      if (effectiveSortField === 'companyName') {
        cmp = a.companyName.localeCompare(b.companyName);
      } else if (effectiveSortField === 'status') {
        cmp =
          SPONSOR_STATUSES.indexOf(a.status) - SPONSOR_STATUSES.indexOf(b.status);
      } else if (effectiveSortField === 'nextFollowUpDate') {
        if (!a.nextFollowUpDate && !b.nextFollowUpDate) cmp = 0;
        else if (!a.nextFollowUpDate) return 1;
        else if (!b.nextFollowUpDate) return -1;
        else cmp = a.nextFollowUpDate.localeCompare(b.nextFollowUpDate);
      } else if (effectiveSortField === 'amountRequested') {
        cmp = a.amountRequested - b.amountRequested;
      } else if (effectiveSortField === 'amountConfirmed') {
        cmp = a.amountConfirmed - b.amountConfirmed;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [
    sponsors,
    searchQuery,
    statusFilter,
    eventFilter,
    ownerFilter,
    effectiveSortField,
    sortDirection,
    user,
  ]);

  if (!user) return null;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'amountRequested' || field === 'amountConfirmed' ? 'desc' : 'asc');
    }
  };

  const handleOpenAdd = () => {
    if (!permissions.canCreateSponsor) {
      setErrorMessage('View-only access: only the Chairperson can add sponsors.');
      return;
    }
    setEditingSponsor(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (sponsor: Sponsor) => {
    if (!permissions.canEditSponsor(sponsor)) {
      setErrorMessage('View-only access: only the Chairperson can edit sponsors.');
      return;
    }
    setEditingSponsor(sponsor);
    setFormOpen(true);
  };

  const handleOpenExistingFromDuplicate = (existing: Sponsor) => {
    setFormOpen(false);
    setActiveLogSponsorId(existing.id);
  };

  const handleSaveSponsor = async (input: SponsorInput) => {
    if (!permissions.canCreateSponsor) {
      throw new Error('Only the Chairperson (Admin) can modify sponsors.');
    }
    setErrorMessage('');
    if (editingSponsor) {
      const updated = await sponsorRepository.update(editingSponsor.id, input);
      setNoticeMessage(`Updated ${updated.companyName}.`);
    } else {
      const created = await sponsorRepository.create({
        ...input,
        createdByUid: user.uid,
        createdByName: user.displayName,
      });
      setNoticeMessage(`Added ${created.companyName} to outreach tracker.`);
    }
  };

  const handleRequestDelete = (sponsor: Sponsor) => {
    if (!permissions.canDeleteSponsor(sponsor)) {
      setErrorMessage('Only the Chairperson (Admin) can delete sponsors.');
      return;
    }
    setDeletingSponsor(sponsor);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSponsor || !permissions.canDeleteSponsor(deletingSponsor)) return;
    try {
      await sponsorRepository.delete(deletingSponsor.id);
      if (activeLogSponsorId === deletingSponsor.id) {
        setActiveLogSponsorId(null);
      }
      setNoticeMessage(`Removed ${deletingSponsor.companyName}.`);
      setDeletingSponsor(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete sponsor.');
    }
  };

  const handleClearFollowUp = async (sponsor: Sponsor) => {
    if (!permissions.canEditSponsor(sponsor)) {
      setErrorMessage('Only the Chairperson (Admin) can clear follow-up reminders.');
      return;
    }
    try {
      await sponsorRepository.update(sponsor.id, { nextFollowUpDate: '' });
      setNoticeMessage(`Cleared follow-up reminder for ${sponsor.companyName}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update follow-up date.');
    }
  };

  const handleAddContactLog = async (
    sponsorId: string,
    entry: { date: string; note: string; channel: ContactChannel },
    extraUpdates?: Partial<SponsorInput>
  ) => {
    if (!permissions.canLogContact) {
      throw new Error('View-only access: only the Chairperson can log outreach.');
    }
    const updated = await sponsorRepository.addContactLog(sponsorId, {
      ...entry,
      loggedByUid: user.uid,
      loggedByName: user.displayName,
    });
    if (extraUpdates) {
      await sponsorRepository.update(sponsorId, extraUpdates);
    }
    setNoticeMessage(`Logged contact for ${updated.companyName}.`);
  };

  const handleUpdateContactLog = async (
    sponsorId: string,
    logId: string,
    updates: { date: string; note: string; channel: ContactChannel }
  ) => {
    if (!permissions.canLogContact) return;
    const updated = await sponsorRepository.updateContactLog(sponsorId, logId, updates);
    setNoticeMessage(`Updated contact entry for ${updated.companyName}.`);
  };

  const handleDeleteContactLog = async (sponsorId: string, logId: string) => {
    if (!permissions.canLogContact) return;
    const updated = await sponsorRepository.deleteContactLog(sponsorId, logId);
    setNoticeMessage(`Removed contact entry from ${updated.companyName}.`);
  };

  const handleCreateDiaryEntry = async (input: DiaryEntryInput) => {
    if (!permissions.canManageDiary) {
      throw new Error('Only the Chairperson can write office diary entries.');
    }
    await diaryRepository.create(input);
    setNoticeMessage('Saved diary entry.');
  };

  const handleUpdateDiaryEntry = async (id: string, updates: Partial<DiaryEntryInput>) => {
    if (!permissions.canManageDiary) return;
    await diaryRepository.update(id, updates);
  };

  const handleDeleteDiaryEntry = async (id: string) => {
    if (!permissions.canManageDiary) return;
    await diaryRepository.delete(id);
    setNoticeMessage('Removed diary entry.');
  };

  const handleSaveEventTarget = async (eventName: string, targetAmount: number) => {
    if (!permissions.canManageEventTargets) {
      setErrorMessage('Only the Chairperson (Admin) can create events or set targets.');
      return;
    }
    await eventTargetRepository.setTarget(eventName, targetAmount);
    setNoticeMessage(
      targetAmount > 0
        ? `Saved ${eventName} (${targetAmount > 0 ? `R ${targetAmount.toLocaleString()}` : 'no target'}).`
        : `Saved event ${eventName}.`
    );
  };

  const handleExportCsv = () => {
    if (sponsors.length === 0) {
      setErrorMessage('Add at least one sponsor before exporting a CSV file.');
      return;
    }
    const csvContent = exportSponsorsToCsv(sponsors, permissions.canViewFollowUps);
    const filename = `wim-sponsors-${getTodayIsoDate()}.csv`;
    downloadCsvFile(filename, csvContent);
    setNoticeMessage(`Exported ${sponsors.length} sponsors (with contact logs) to ${filename}.`);
  };

  const handleDownloadTemplate = () => {
    downloadCsvFile('wim-sponsor-tracker-template.csv', generateCsvTemplate());
    setNoticeMessage('Downloaded CSV template with sponsor headers.');
  };

  const handleBulkImport = async (records: SponsorInput[], mode: 'add' | 'merge') => {
    if (!permissions.canImportCsv) {
      throw new Error('Only the Chairperson (Admin) can import CSV files.');
    }
    const attributed = records.map((r) => ({
      ...r,
      assignedToName: r.assignedToName || user.displayName,
      createdByUid: user.uid,
      createdByName: user.displayName,
    }));
    const result = await sponsorRepository.bulkImport(attributed, mode);
    const parts: string[] = [];
    if (result.added > 0) parts.push(`${result.added} added`);
    if (result.updated > 0) parts.push(`${result.updated} updated`);
    setNoticeMessage(`CSV import complete (${parts.join(', ') || 'no changes'}).`);
    return { added: result.added, updated: result.updated };
  };

  const handleResetSampleData = async () => {
    if (!permissions.canResetOrClearWorkspace) {
      setErrorMessage('Only the Chairperson (Admin) can reset workspace data.');
      return;
    }
    await sponsorRepository.resetSampleData();
    setNoticeMessage('Sample WIM sponsors restored.');
  };

  const handleClearAllSponsors = async () => {
    if (!permissions.canResetOrClearWorkspace) {
      setErrorMessage('Only the Chairperson (Admin) can clear all sponsor records.');
      return;
    }
    await sponsorRepository.clearAll();
    setNoticeMessage('All sponsors cleared from local storage.');
  };

  /* =========================================================
     MENTORSHIP HANDLERS
     ========================================================= */

  const handleSelectCycle = (cycle: string) => {
    void mentorshipRepository.updateSettings({ activeCycle: cycle });
  };

  const handleAddCycle = async (cycleName: string) => {
    if (!permissions.canManageMentorship) {
      setErrorMessage('Only Chairperson or Mentorship Lead can add programme cycles.');
      return;
    }
    await mentorshipRepository.addCycle(cycleName);
    setNoticeMessage(`Switched to cycle ${cycleName.trim()}.`);
    if (permissions.canViewRenewals) {
      const due = getDueRenewalsCount(sponsors);
      if (due > 0) {
        setNewCycleRenewalPrompt({ cycle: cycleName.trim(), count: due });
      }
    }
  };

  const handleSaveMentorshipSettings = async (updates: Partial<MentorshipSettings>) => {
    if (!permissions.canManageMentorshipSettings) {
      throw new Error('Only Chairperson or Mentorship Lead can update mentorship settings.');
    }
    await mentorshipRepository.updateSettings(updates);
    setNoticeMessage('Saved mentorship programme rules.');
  };

  const handleResetMentorshipSampleData = async () => {
    if (!permissions.canManageMentorshipSettings) {
      setErrorMessage('Only Chairperson or Mentorship Lead can restore mentorship sample data.');
      return;
    }
    await mentorshipRepository.resetSampleData();
    setNoticeMessage('Sample mentorship data restored.');
  };

  const handleSavePerson = async (input: MentorshipPersonInput) => {
    if (!permissions.canManageMentorship) {
      throw new Error('Only Chairperson or Mentorship Lead can modify mentorship people.');
    }
    if (editingPerson) {
      const updated = await mentorshipRepository.updatePerson(editingPerson.id, input);
      setNoticeMessage(`Updated ${updated.fullName}.`);
    } else {
      const created = await mentorshipRepository.createPerson(input);
      setNoticeMessage(`Added ${created.fullName} to Mentorship (${created.cycle}).`);
    }
  };

  const handleConfirmDeletePerson = async () => {
    if (!deletingPerson || !permissions.canManageMentorship) return;
    await mentorshipRepository.deletePerson(deletingPerson.id);
    if (activePersonDrawerId === deletingPerson.id) {
      setActivePersonDrawerId(null);
    }
    setNoticeMessage(`Removed ${deletingPerson.fullName}.`);
    setDeletingPerson(null);
  };

  const handleUpdateApplicationReview = async (
    applicationId: string,
    updates: {
      checklist?: ApplicationReviewerChecklist;
      reviewerNotes?: string;
      status?: MentorshipApplicationStatus;
      statusNote?: string;
    }
  ) => {
    if (!permissions.canManageMentorship) {
      throw new Error(
        'Only the Chairperson or Mentorship Lead can update mentorship applications.'
      );
    }
    const updated = await mentorshipRepository.updateApplicationReview(
      effectiveUser ?? user,
      applicationId,
      updates
    );
    if (updates.status) {
      setNoticeMessage(`${updated.fullName} marked as ${updated.status}.`);
    }
  };

  const handleSaveCodeOfConduct = async (updates: { version: string; text: string }) => {
    if (!permissions.canManageMentorshipSettings) {
      throw new Error('Only Chairperson or Mentorship Lead can update Code of Conduct.');
    }
    await mentorshipRepository.updateSettings({
      codeOfConduct: {
        version: updates.version,
        text: updates.text,
        updatedAt: new Date().toISOString(),
        updatedBy: user.displayName,
      },
    });
    setNoticeMessage(`Updated Code of Conduct (${updates.version}).`);
  };

  const handleExportApplicationsCsv = () => {
    const cycleApps = mentorshipApplications.filter(
      (a) => a.cycle === mentorshipSettings.activeCycle
    );
    if (cycleApps.length === 0) {
      setErrorMessage(`No applications found in ${mentorshipSettings.activeCycle}.`);
      return;
    }
    const csv = exportApplicationsToCsv(cycleApps, permissions.canViewMentorshipPersonalDetails);
    const filename = `wim-mentorship-applications-${mentorshipSettings.activeCycle.replace('/', '-')}.csv`;
    downloadCsvFile(filename, csv);
    setNoticeMessage(
      `Exported ${cycleApps.length} applications (with status history) to ${filename}.`
    );
  };

  const handleSavePairing = async (input: MentorshipPairingInput) => {
    if (!permissions.canManageMentorship) {
      throw new Error('Only Chairperson or Mentorship Lead can modify pairings.');
    }
    if (editingPairing) {
      await mentorshipRepository.updatePairing(editingPairing.id, input);
      setNoticeMessage('Updated mentorship pairing.');
    } else {
      await mentorshipRepository.createPairing(input);
      if (input.replacesPairingId) {
        setReMatchingFrom(null);
        setNoticeMessage(
          'Created replacement pairing and preserved linked history from the prior pairing.'
        );
      } else {
        setNoticeMessage('Created mentorship pairing.');
      }
    }
  };

  const handleReMatchAction = async (
    requestId: string,
    action: {
      kind: 'pause' | 'end' | 'resolve_with_replacement';
      outcome?: PairingOutcome;
    }
  ) => {
    if (!permissions.canManageReMatchQueue) {
      throw new Error('Only Chairperson or Mentorship Lead can handle re-match requests.');
    }
    await mentorshipRepository.handleReMatchAction(effectiveUser ?? user, requestId, action);
    setNoticeMessage(
      action.kind === 'pause'
        ? 'Pairing paused for sensitive follow-up.'
        : `Pairing updated (${action.outcome ?? 'ended'}) and re-match request resolved.`
    );
  };

  const handleSubmitCommitteeReMatch = async (input: {
    pairingId: string;
    reason: ReMatchReason;
    privateNote?: string;
  }) => {
    await mentorshipRepository.submitReMatchRequest(effectiveUser ?? user, input);
    setNoticeMessage('Logged re-match request confidentially in the Re-match queue.');
  };

  const handleOpenSuggestedMatchForPairing = (pairing: MentorshipPairing) => {
    const peopleById = new Map(mentorshipPeople.map((p) => [p.id, p]));
    const label = formatPairingLabel(pairing, peopleById);
    const labelText = `${label.mentorName} × ${label.menteeNames.join(', ') || 'Mentee'}`;
    setReMatchingFrom({
      pairingId: pairing.id,
      label: labelText,
      menteeId: pairing.menteeIds[0],
    });
    const el = document.getElementById('suggested-matches-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setNoticeMessage(
      `Ready to create a linked replacement for ${labelText}. Select a suggested match below or click "New pairing".`
    );
  };

  const handleEndPairing = async (pairing: MentorshipPairing) => {
    if (!permissions.canManageMentorship) return;
    await mentorshipRepository.updatePairing(pairing.id, {
      status: 'ended',
      endDate: pairing.endDate || getTodayIsoDate(),
    });
    setNoticeMessage('Marked pairing as ended.');
  };

  const handleConfirmDeletePairing = async () => {
    if (!deletingPairing || !permissions.canManageMentorship) return;
    await mentorshipRepository.deletePairing(deletingPairing.id);
    setNoticeMessage('Removed mentorship pairing.');
    setDeletingPairing(null);
  };

  const handleSaveCheckIn = async (input: MentorshipCheckInInput) => {
    if (!permissions.canManageMentorship) {
      throw new Error('Only Chairperson or Mentorship Lead can log check-ins.');
    }
    if (editingCheckIn) {
      await mentorshipRepository.updateCheckIn(editingCheckIn.id, input);
      setNoticeMessage('Updated check-in entry.');
    } else {
      await mentorshipRepository.createCheckIn({
        ...input,
        loggedByRole: effectiveUser?.role ?? user.role,
      });
      setNoticeMessage('Logged mentorship check-in.');
    }
  };

  const handleConfirmDeleteCheckIn = async () => {
    if (!deletingCheckIn || !permissions.canManageMentorship) return;
    await mentorshipRepository.deleteCheckIn(deletingCheckIn.id);
    setNoticeMessage('Removed check-in entry.');
    setDeletingCheckIn(null);
  };

  const handleExportPeopleCsv = () => {
    const cyclePeople = mentorshipPeople.filter(
      (p) => p.cycle === mentorshipSettings.activeCycle
    );
    if (cyclePeople.length === 0) {
      setErrorMessage(`No mentorship people found in ${mentorshipSettings.activeCycle}.`);
      return;
    }
    const csv = exportPeopleToCsv(cyclePeople, permissions.canViewMentorshipPersonalDetails);
    const filename = `wim-mentorship-people-${mentorshipSettings.activeCycle.replace('/', '-')}.csv`;
    downloadCsvFile(filename, csv);
    setNoticeMessage(`Exported ${cyclePeople.length} people to ${filename}.`);
  };

  const handleExportPairingsCsv = () => {
    const cyclePairings = mentorshipPairings.filter(
      (p) => p.cycle === mentorshipSettings.activeCycle
    );
    if (cyclePairings.length === 0) {
      setErrorMessage(`No mentorship pairings found in ${mentorshipSettings.activeCycle}.`);
      return;
    }
    const csv = exportPairingsToCsv(
      cyclePairings,
      mentorshipPeople,
      mentorshipCheckIns,
      permissions.canViewMentorshipPersonalDetails
    );
    const filename = `wim-mentorship-pairings-${mentorshipSettings.activeCycle.replace('/', '-')}.csv`;
    downloadCsvFile(filename, csv);
    setNoticeMessage(
      `Exported ${cyclePairings.length} pairings (with check-in history) to ${filename}.`
    );
  };

  const handleImportPeopleCsv = async (
    records: MentorshipPersonInput[],
    mode: 'add' | 'merge'
  ) => {
    if (!permissions.canManageMentorship) {
      throw new Error('Only Chairperson or Mentorship Lead can import mentorship CSVs.');
    }
    const res = await mentorshipRepository.bulkImportPeople(records, mode);
    setNoticeMessage(
      `Imported mentorship people (${res.added} added, ${res.updated} updated).`
    );
    return res;
  };

  const handleImportPairingsCsv = async (
    records: MentorshipPairingInput[],
    mode: 'add' | 'merge'
  ) => {
    if (!permissions.canManageMentorship) {
      throw new Error('Only Chairperson or Mentorship Lead can import mentorship CSVs.');
    }
    const res = await mentorshipRepository.bulkImportPairings(records, mode);
    setNoticeMessage(
      `Imported mentorship pairings (${res.added} added, ${res.updated} updated).`
    );
    return res;
  };

  const handleRevealSponsorContact = (sponsor: Sponsor) => {
    if (revealedSponsorIds.has(sponsor.id)) return;
    setRevealedSponsorIds((prev) => new Set(prev).add(sponsor.id));
    void privacyRepository.logPiiReveal(effectiveUser ?? user, {
      targetType: 'sponsor',
      targetId: sponsor.id,
      targetLabel: `${sponsor.companyName} (${sponsor.contactPerson})`,
      fieldsRevealed: ['email', 'phone'],
    });
  };

  const handleRevealPersonContact = (person: MentorshipPerson) => {
    if (revealedPersonIds.has(person.id)) return;
    setRevealedPersonIds((prev) => new Set(prev).add(person.id));
    void privacyRepository.logPiiReveal(effectiveUser ?? user, {
      targetType: 'mentorship_person',
      targetId: person.id,
      targetLabel: `${person.fullName} (${person.role})`,
      fieldsRevealed: ['email', 'phone'],
    });
  };

  const handleRevealApplicationContact = (application: MentorshipApplication) => {
    if (revealedApplicationIds.has(application.id)) return;
    setRevealedApplicationIds((prev) => new Set(prev).add(application.id));
    void privacyRepository.logPiiReveal(effectiveUser ?? user, {
      targetType: 'mentorship_application',
      targetId: application.id,
      targetLabel: `${application.fullName} (${application.role} application)`,
      fieldsRevealed: ['email', 'phone'],
    });
  };

  const handleDeletePersonPersonalData = async (
    person: MentorshipPerson,
    typedName: string
  ) => {
    if (!permissions.canDeletePersonData) {
      throw new Error('Only the Chairperson can delete personal details.');
    }
    await privacyRepository.deletePersonPersonalData(user, person.id, typedName);
    setNoticeMessage(
      `Anonymised personal details for ${person.fullName}. Anonymised programme counts remain intact.`
    );
  };

  const handleSendMentorshipReminder = async (params: {
    pairing: MentorshipPairing;
    mentor?: MentorshipPerson;
    mentees: MentorshipPerson[];
    daysSinceLast: number;
    overdueDaysThreshold: number;
  }) => {
    const actor = effectiveUser ?? user;
    const res = await notificationService.sendOverdueCheckInReminder(actor, params);
    setNoticeMessage(
      `Sent ${res.sentCount} in-app check-in reminder${res.sentCount === 1 ? '' : 's'} to pairing participants.`
    );
    if (res.emailPreviews[0]) {
      setEmailPreview(res.emailPreviews[0]);
    }
  };

  const handleCreateRenewalFollowUps = async (params: {
    sponsorIds: string[];
    followUpDate: string;
    cycle: string;
    emailSubject: string;
    emailBody: string;
  }) => {
    const selectedSponsors = sponsors.filter((s) => params.sponsorIds.includes(s.id));
    if (selectedSponsors.length === 0) return;

    if (permissions.isAdmin) {
      for (const s of selectedSponsors) {
        await sponsorRepository.update(s.id, { nextFollowUpDate: params.followUpDate });
        await sponsorRepository.addContactLog(s.id, {
          date: getTodayIsoDate(),
          channel: 'Email',
          note: `Scheduled ${params.cycle} renewal outreach (follow-up set for ${params.followUpDate}).`,
          loggedByUid: user.uid,
          loggedByName: user.displayName,
        });
      }
      setNoticeMessage(
        `Scheduled ${params.cycle} renewal follow-ups for ${selectedSponsors.length} sponsor(s).`
      );
    } else {
      setNoticeMessage(
        `Prepared ${params.cycle} renewal outreach draft for ${selectedSponsors.length} sponsor(s).`
      );
    }

    const firstWithEmail = selectedSponsors.find((s) => s.email?.trim()) ?? selectedSponsors[0];
    if (firstWithEmail) {
      const rendered = renderRenewalEmail(
        { subject: params.emailSubject, body: params.emailBody },
        firstWithEmail,
        params.cycle,
        user.displayName
      );
      setEmailPreview({
        toEmail: firstWithEmail.email || 'sponsor@example.invalid',
        toName: firstWithEmail.contactPerson || firstWithEmail.companyName,
        subject: rendered.subject,
        body: rendered.body,
        mailtoHref: rendered.mailtoHref,
        consentAllowed: Boolean(firstWithEmail.email?.trim()),
        consentReason: firstWithEmail.email?.trim()
          ? 'Corporate sponsorship renewal contact.'
          : 'No email address saved on this sponsor record.',
      });
    }
  };

  const handleNavigateNotificationTarget = (notif: AppNotification) => {
    const validRoutes: AppRoute[] = [
      'dashboard',
      'diary',
      'sponsors',
      'followups',
      'events',
      'documents',
      'renewals',
      'mentorship-overview',
      'mentorship-applications',
      'mentorship-people',
      'mentorship-pairings',
      'mentorship-checkins',
      'my-privacy',
      'privacy-requests',
      'retention-review',
      'notification-settings',
      'help',
      'feedback',
      'settings',
    ];
    if (notif.targetRoute && validRoutes.includes(notif.targetRoute as AppRoute)) {
      handleNavigate(notif.targetRoute as AppRoute);
    }
  };

  const handleMentorshipPrimaryAction = () => {
    if (!permissions.canManageMentorship) return;
    if ((mentorshipSettings.archivedCycles ?? []).includes(mentorshipSettings.activeCycle)) {
      setErrorMessage(
        `Cycle ${mentorshipSettings.activeCycle} is archived and read-only. Switch to an active cycle to add records.`
      );
      return;
    }
    if (activeRoute === 'mentorship-people') {
      setEditingPerson(null);
      setPersonFormOpen(true);
    } else if (activeRoute === 'mentorship-checkins') {
      setEditingCheckIn(null);
      setDefaultCheckInPairingId(undefined);
      setCheckInFormOpen(true);
    } else {
      setEditingPairing(null);
      setPrefillMatch(
        reMatchingFrom
          ? {
              menteeId: reMatchingFrom.menteeId,
              replacesPairingId: reMatchingFrom.pairingId,
              replacesLabel: reMatchingFrom.label,
            }
          : null
      );
      setPairingFormOpen(true);
    }
  };

  const handleNavigate = (route: AppRoute) => {
    if (
      !isAllowedCommitteeRoute(
        route,
        permissions.canAccessSponsorshipPages,
        permissions.canViewFollowUps,
        permissions.canManagePrivacyRequests,
        permissions.canManageFeedbackInbox
      )
    ) {
      const fallback = getFallbackCommitteeRoute(permissions.canAccessSponsorshipPages);
      setActiveRoute(fallback);
      window.history.replaceState({}, '', COMMITTEE_ROUTE_TO_PATH[fallback]);
      return;
    }
    if (route === 'mentorship-people') {
      setPeopleInitialRole('All');
    }
    if (route === 'mentorship-checkins') {
      setCheckInsInitialPairingId('All');
    }
    setActiveRoute(route);
    window.history.pushState({}, '', COMMITTEE_ROUTE_TO_PATH[route]);
  };

  const navigateToFilteredSponsors = (
    nextStatus: SponsorStatus | 'All' = 'All',
    nextEvent = 'All'
  ) => {
    setStatusFilter(nextStatus);
    setEventFilter(nextEvent);
    handleNavigate('sponsors');
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setEventFilter('All');
    setOwnerFilter('All');
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={handleNavigate}
      user={user}
      permissions={permissions}
      isRealChairperson={isRealChairperson}
      previewRole={previewRole}
      onChangePreviewRole={onChangePreviewRole}
      onSignOut={() => void signOut()}
      onAddSponsor={handleOpenAdd}
      onMentorshipPrimaryAction={handleMentorshipPrimaryAction}
      onOpenPrivacyNotice={onOpenPrivacyNotice}
      privacyNoticeVersion={privacyNotice.version}
      dueFollowUpCount={dueFollowUpCount}
      openTaskCount={openTaskCount}
      overdueCheckInCount={overdueMentorshipCheckInCount}
      pendingApplicationCount={pendingApplicationCount}
      openPrivacyRequestCount={openPrivacyRequestCount}
      retentionCandidateCount={retentionCandidates.length}
      missingDocsCount={roleFilteredMissingDocsCount}
      renewalsDueCount={renewalsDueCount}
      openFeedbackCount={openFeedbackCount}
      notifications={committeeNotifications}
      notificationReadIds={notificationReadIds}
      onMarkNotificationRead={(id) =>
        void notificationService.markAsRead((effectiveUser ?? user).uid, id)
      }
      onMarkAllNotificationsRead={(ids) =>
        void notificationService.markAllAsRead((effectiveUser ?? user).uid, ids)
      }
      onNavigateNotificationTarget={handleNavigateNotificationTarget}
      onPreviewNotificationEmail={(notif) =>
        setEmailPreview(notificationService.buildEmailPreview(notif, effectiveUser ?? user))
      }
    >
      <div className={reportingSponsor ? 'space-y-5 no-print' : 'space-y-5'}>
        {isRealChairperson && previewRole !== 'none' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAD9E0] bg-white/90 px-4 py-2.5 text-xs text-[#473E42]">
            <span>
              Previewing as <strong>{previewRole}</strong> —{' '}
              {previewRole === 'Mentorship Lead'
                ? 'full edit access strictly within Mentorship menus (Overview, Applications, People, Pairings, and Check-ins).'
                : previewRole === 'Treasurer'
                  ? 'financial documents (Invoices & Proof of payment), Renewals, and view-only Sponsors & Events.'
                  : previewRole === 'Sponsorship Officer'
                    ? 'Proposals & MOUs, Sponsor Impact Reports (edit/export), and Renewals.'
                    : 'view-only across Sponsors, Events, shared updates & Mentorship summaries (Follow-ups and personal participant details hidden).'}
            </span>
            <button
              type="button"
              onClick={() => onChangePreviewRole('none')}
              className="font-medium text-[#B83268] hover:underline cursor-pointer"
            >
              Return to Chairperson view
            </button>
          </div>
        )}

        {newCycleRenewalPrompt && permissions.canViewRenewals && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5B8CB] bg-[#FDF0F5] px-4 py-3 text-xs text-[#6E1A3D]">
            <span>
              New cycle <strong>{newCycleRenewalPrompt.cycle}</strong> added —{' '}
              {newCycleRenewalPrompt.count} previous sponsor
              {newCycleRenewalPrompt.count === 1 ? ' is' : 's are'} in the renewal window. Create
              renewal follow-ups now?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewCycleRenewalPrompt(null);
                  handleNavigate('renewals');
                }}
                className="rounded-lg bg-[#B83268] px-3 py-1 font-medium text-white hover:bg-[#9E2556] cursor-pointer"
              >
                Open Renewals
              </button>
              <button
                type="button"
                onClick={() => setNewCycleRenewalPrompt(null)}
                className="rounded-lg px-2 py-1 text-[#73666B] hover:text-[#171315] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="rounded-lg p-1 hover:bg-rose-100 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {noticeMessage && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{noticeMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setNoticeMessage('')}
              className="rounded-lg p-1 hover:bg-emerald-100 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl border border-[#EFE2E8] bg-white/80"
                />
              ))}
            </div>
            <div className="h-64 rounded-2xl border border-[#EFE2E8] bg-white/80" />
          </div>
        ) : (
          <>
            {activeRoute === 'dashboard' && (
              <DashboardOverviewPage
                sponsors={sponsors}
                diaryEntries={diaryEntries}
                eventTargets={eventTargets}
                permissions={permissions}
                reportsOutstandingCount={reportsOutstandingCount}
                renewalsDueCount={renewalsDueCount}
                onOpenContactLog={(s) => setActiveLogSponsorId(s.id)}
                onEditSponsor={handleOpenEdit}
                onClearFollowUp={handleClearFollowUp}
                onNavigateToSponsors={navigateToFilteredSponsors}
                onNavigateToEvents={() => handleNavigate('events')}
                onNavigateToDiary={() => handleNavigate('diary')}
                onNavigateToRenewals={() => handleNavigate('renewals')}
                onOpenBulkReports={() => setBulkReportsOpen(true)}
              />
            )}

            {activeRoute === 'diary' && (
              <DiaryPage
                entries={diaryEntries}
                currentUser={user}
                canManageDiary={permissions.canManageDiary}
                onCreateEntry={handleCreateDiaryEntry}
                onUpdateEntry={handleUpdateDiaryEntry}
                onDeleteEntry={handleDeleteDiaryEntry}
              />
            )}

            {activeRoute === 'sponsors' && (
              <SponsorsPage
                sponsors={sponsors}
                filteredSponsors={filteredSponsors}
                distinctEvents={distinctEvents}
                distinctOwners={distinctOwners}
                permissions={permissions}
                revealedSponsorIds={revealedSponsorIds}
                onRevealSponsorContact={handleRevealSponsorContact}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                eventFilter={eventFilter}
                onEventFilterChange={setEventFilter}
                ownerFilter={ownerFilter}
                onOwnerFilterChange={setOwnerFilter}
                onClearFilters={clearAllFilters}
                sortField={effectiveSortField}
                sortDirection={sortDirection}
                onSort={handleSort}
                onOpenContactLog={(s) => setActiveLogSponsorId(s.id)}
                onEditSponsor={handleOpenEdit}
                onDeleteSponsor={handleRequestDelete}
                onAddSponsor={handleOpenAdd}
                onOpenCsvImport={() => setCsvImportOpen(true)}
                onExportCsv={handleExportCsv}
                onDownloadTemplate={handleDownloadTemplate}
                onOpenBulkReports={() => setBulkReportsOpen(true)}
              />
            )}

            {activeRoute === 'followups' && permissions.canViewFollowUps && (
              <FollowUpsPage
                sponsors={sponsors}
                currentUser={user}
                permissions={permissions}
                onOpenContactLog={(s) => setActiveLogSponsorId(s.id)}
                onEditSponsor={handleOpenEdit}
                onClearFollowUp={handleClearFollowUp}
              />
            )}

            {activeRoute === 'events' && (
              <EventsPage
                sponsors={sponsors}
                eventTargets={eventTargets}
                canManageTargets={permissions.canManageEventTargets}
                onSaveEventTarget={handleSaveEventTarget}
                onSelectEvent={(ev) => navigateToFilteredSponsors('All', ev)}
                onAddSponsor={handleOpenAdd}
              />
            )}

            {activeRoute === 'documents' && permissions.canViewDocuments && (
              <DocumentsPage
                documents={documents}
                missingIssues={missingDocumentIssues}
                sponsors={sponsors}
                events={distinctEvents}
                cycles={mentorshipSettings.cycles}
                currentUser={effectiveUser ?? user}
                permissions={permissions}
                onOpenUpload={(prefillSponsor, prefillType) =>
                  setDocUploadState({
                    open: true,
                    sponsor: prefillSponsor ?? null,
                    docType: prefillType,
                    reuploadDoc: null,
                  })
                }
                onOpenReupload={(doc) =>
                  setDocUploadState({
                    open: true,
                    reuploadDoc: doc,
                  })
                }
                onPreviewDocument={(doc) => setPreviewingDoc(doc)}
                onOpenSponsorDrawer={(s) => setActiveLogSponsorId(s.id)}
                onNotice={(msg) => setNoticeMessage(msg)}
              />
            )}

            {activeRoute === 'renewals' && permissions.canViewRenewals && (
              <RenewalsPage
                sponsors={sponsors}
                cycles={mentorshipSettings.cycles}
                activeCycle={mentorshipSettings.activeCycle}
                senderName={user.displayName}
                permissions={permissions}
                onOpenSponsorDrawer={(s) => setActiveLogSponsorId(s.id)}
                onCreateRenewalFollowUps={handleCreateRenewalFollowUps}
              />
            )}

            {activeRoute === 'mentorship-overview' && (
              <MentorshipOverviewPage
                people={mentorshipPeople}
                applications={mentorshipApplications}
                pairings={mentorshipPairings}
                checkIns={mentorshipCheckIns}
                reMatchRequests={reMatchRequests}
                canManageReMatchQueue={permissions.canManageReMatchQueue}
                surveySummary={mentorshipSurveySummary}
                settings={mentorshipSettings}
                canManageMentorship={permissions.canManageMentorship}
                onSelectCycle={handleSelectCycle}
                onAddCycle={handleAddCycle}
                onOpenPublicFormPreview={() => setPublicFormOpen(true)}
                onOpenImpactReport={() => setImpactReportOpen(true)}
                onNavigateApplications={() => handleNavigate('mentorship-applications')}
                onNavigatePeople={(roleFilter) => {
                  setPeopleInitialRole(roleFilter ?? 'All');
                  handleNavigate('mentorship-people');
                }}
                onNavigatePairings={() => handleNavigate('mentorship-pairings')}
                onNavigateCheckIns={(pairingId) => {
                  setCheckInsInitialPairingId(pairingId ?? 'All');
                  handleNavigate('mentorship-checkins');
                }}
              />
            )}

            {activeRoute === 'mentorship-applications' && (
              <MentorshipApplicationsPage
                applications={mentorshipApplications}
                settings={mentorshipSettings}
                canManageMentorship={permissions.canManageMentorship}
                canViewPersonalDetails={permissions.canViewMentorshipPersonalDetails}
                canMaskPersonalDetails={permissions.canMaskPersonalDetails}
                revealedApplicationIds={revealedApplicationIds}
                onRevealApplicationContact={handleRevealApplicationContact}
                onSelectCycle={handleSelectCycle}
                onAddCycle={handleAddCycle}
                onOpenPublicFormPreview={() => setPublicFormOpen(true)}
                onOpenApplicationDrawer={(app) => setActiveApplicationDrawerId(app.id)}
                onOpenCodeOfConduct={() => setCodeOfConductModalOpen(true)}
                onExportCsv={handleExportApplicationsCsv}
              />
            )}

            {activeRoute === 'mentorship-people' && (
              <MentorshipPeoplePage
                key={peopleInitialRole}
                people={mentorshipPeople}
                settings={mentorshipSettings}
                canManageMentorship={permissions.canManageMentorship}
                canViewPersonalDetails={permissions.canViewMentorshipPersonalDetails}
                canMaskPersonalDetails={permissions.canMaskPersonalDetails}
                revealedPersonIds={revealedPersonIds}
                onRevealPersonContact={handleRevealPersonContact}
                registeredEmails={registeredEmails}
                pendingInvitePersonIds={pendingInvitePersonIds}
                initialRoleFilter={peopleInitialRole}
                onSelectCycle={handleSelectCycle}
                onAddCycle={handleAddCycle}
                onOpenPublicFormPreview={() => setPublicFormOpen(true)}
                onOpenPersonDrawer={(p) => setActivePersonDrawerId(p.id)}
                onAddPerson={() => {
                  setEditingPerson(null);
                  setPersonFormOpen(true);
                }}
                onEditPerson={(p) => {
                  setEditingPerson(p);
                  setPersonFormOpen(true);
                }}
                onDeletePerson={(p) => setDeletingPerson(p)}
                onInvitePerson={(p) => setInvitingPerson(p)}
                onOpenCsvImport={() => setMentorshipCsvModal({ open: true, kind: 'people' })}
                onExportCsv={handleExportPeopleCsv}
                onDownloadTemplate={() => {
                  downloadCsvFile(
                    'wim-mentorship-people-template.csv',
                    generatePeopleCsvTemplate()
                  );
                  setNoticeMessage('Downloaded Mentorship People CSV template.');
                }}
              />
            )}

            {activeRoute === 'mentorship-pairings' && (
              <>
                {reMatchingFrom && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5B8CB] bg-[#FDF0F5] px-4 py-2.5 text-xs text-[#6E1A3D]">
                    <span>
                      Linking replacement pairing for{' '}
                      <strong>{reMatchingFrom.label}</strong> — choose a suggested match below or
                      click <strong>New pairing</strong> to preserve prior check-in history.
                    </span>
                    <button
                      type="button"
                      onClick={() => setReMatchingFrom(null)}
                      className="font-semibold text-[#9E2556] hover:underline cursor-pointer"
                    >
                      Cancel link
                    </button>
                  </div>
                )}
                <MentorshipPairingsPage
                  people={mentorshipPeople}
                  applications={mentorshipApplications}
                  pairings={mentorshipPairings}
                  checkIns={mentorshipCheckIns}
                  reMatchRequests={reMatchRequests}
                  canManageReMatchQueue={permissions.canManageReMatchQueue}
                  settings={mentorshipSettings}
                  canManageMentorship={permissions.canManageMentorship}
                  onSelectCycle={handleSelectCycle}
                  onAddCycle={handleAddCycle}
                  onOpenPublicFormPreview={() => setPublicFormOpen(true)}
                  onCreatePairing={() => {
                    setEditingPairing(null);
                    setPrefillMatch(
                      reMatchingFrom
                        ? {
                            menteeId: reMatchingFrom.menteeId,
                            replacesPairingId: reMatchingFrom.pairingId,
                            replacesLabel: reMatchingFrom.label,
                          }
                        : null
                    );
                    setPairingFormOpen(true);
                  }}
                  onCreateFromSuggestion={(mentorId, menteeId) => {
                    setEditingPairing(null);
                    setPrefillMatch({
                      mentorId,
                      menteeId,
                      replacesPairingId: reMatchingFrom?.pairingId,
                      replacesLabel: reMatchingFrom?.label,
                    });
                    setPairingFormOpen(true);
                  }}
                  onEditPairing={(pairing) => {
                    setEditingPairing(pairing);
                    setPrefillMatch(null);
                    setPairingFormOpen(true);
                  }}
                  onEndPairing={handleEndPairing}
                  onDeletePairing={(pairing) => setDeletingPairing(pairing)}
                  onOpenCheckInsForPairing={(pairingId) => {
                    setCheckInsInitialPairingId(pairingId);
                    setActiveRoute('mentorship-checkins');
                  }}
                  onHandleReMatchAction={handleReMatchAction}
                  onRequestReMatch={(pairing) => setReMatchTargetPairing(pairing)}
                  onOpenSuggestedMatchForPairing={handleOpenSuggestedMatchForPairing}
                  onOpenCsvImport={() => setMentorshipCsvModal({ open: true, kind: 'pairings' })}
                  onExportCsv={handleExportPairingsCsv}
                  onDownloadTemplate={() => {
                    downloadCsvFile(
                      'wim-mentorship-pairings-template.csv',
                      generatePairingsCsvTemplate()
                    );
                    setNoticeMessage('Downloaded Mentorship Pairings CSV template.');
                  }}
                />
              </>
            )}

            {activeRoute === 'mentorship-checkins' && (
              <MentorshipCheckInsPage
                key={checkInsInitialPairingId}
                people={mentorshipPeople}
                pairings={mentorshipPairings}
                checkIns={mentorshipCheckIns}
                settings={mentorshipSettings}
                canManageMentorship={permissions.canManageMentorship}
                senderName={user.displayName}
                initialPairingFilterId={checkInsInitialPairingId}
                onSelectCycle={handleSelectCycle}
                onAddCycle={handleAddCycle}
                onOpenPublicFormPreview={() => setPublicFormOpen(true)}
                onLogCheckIn={(pairingId) => {
                  setEditingCheckIn(null);
                  setDefaultCheckInPairingId(pairingId);
                  setCheckInFormOpen(true);
                }}
                onEditCheckIn={(entry) => {
                  setEditingCheckIn(entry);
                  setDefaultCheckInPairingId(undefined);
                  setCheckInFormOpen(true);
                }}
                onDeleteCheckIn={(entry) => setDeletingCheckIn(entry)}
                onSendReminder={handleSendMentorshipReminder}
              />
            )}

            {activeRoute === 'my-privacy' && (
              <MyDataPrivacyView
                user={user}
                consent={ownConsent}
                notice={privacyNotice}
                ownRequests={ownPrivacyRequests}
                onOpenPrivacyNotice={onOpenPrivacyNotice}
              />
            )}

            {activeRoute === 'notification-settings' && (
              <NotificationSettingsPage
                currentUser={effectiveUser ?? user}
                userConsent={ownConsent}
                onOpenPrivacySettings={() => handleNavigate('my-privacy')}
                onSavedNotice={(msg) => setNoticeMessage(msg)}
              />
            )}

            {activeRoute === 'privacy-requests' && permissions.canManagePrivacyRequests && (
              <PrivacyRequestsPage
                currentUser={user}
                requests={allPrivacyRequests}
                auditLogs={piiAuditLogs}
              />
            )}

            {activeRoute === 'retention-review' && permissions.canManageRetention && (
              <RetentionReviewPage
                currentUser={user}
                candidates={retentionCandidates}
                retentionSettings={retentionSettings}
                archivedCycles={mentorshipSettings.archivedCycles ?? []}
                onOpenSettings={() => handleNavigate('settings')}
              />
            )}

            {activeRoute === 'help' && (
              <HelpPage
                key={helpTick}
                currentUser={effectiveUser ?? user}
                mentorshipSettings={mentorshipSettings}
                isChairperson={permissions.canEditHelpGuide}
                onOpenChecklist={() => setChecklistOpen(true)}
                onOpenSettingsHelpEditor={
                  permissions.canEditHelpGuide ? () => handleNavigate('settings') : undefined
                }
              />
            )}

            {activeRoute === 'feedback' && permissions.canManageFeedbackInbox && (
              <FeedbackInboxPage
                currentUser={effectiveUser ?? user}
                items={feedbackItems}
                committeeNames={distinctOwners}
              />
            )}

            {activeRoute === 'settings' && (
              <SettingsPage
                currentUser={user}
                sponsorCount={sponsors.length}
                permissions={permissions}
                mentorshipSettings={mentorshipSettings}
                privacyNotice={privacyNotice}
                retentionSettings={retentionSettings}
                userConsent={ownConsent}
                ownPrivacyRequests={ownPrivacyRequests}
                onSaveMentorshipSettings={handleSaveMentorshipSettings}
                onResetMentorshipSampleData={handleResetMentorshipSampleData}
                onExportCsv={handleExportCsv}
                onResetSampleData={handleResetSampleData}
                onClearAllSponsors={handleClearAllSponsors}
                onOpenPrivacyNotice={onOpenPrivacyNotice}
                onOpenRetentionReview={() => handleNavigate('retention-review')}
                onOpenNotificationSettings={() => handleNavigate('notification-settings')}
                onPreviewEmailTemplate={(preview) => setEmailPreview(preview)}
              />
            )}
          </>
        )}
      </div>

      {/* Add / Edit Sponsor Modal */}
      <SponsorFormModal
        open={formOpen}
        initialSponsor={editingSponsor}
        existingSponsors={sponsors}
        existingEvents={distinctEvents}
        committeeMembers={committeeMembers}
        currentUser={user}
        onSave={handleSaveSponsor}
        onOpenExistingSponsor={handleOpenExistingFromDuplicate}
        onClose={() => setFormOpen(false)}
      />

      {/* Contact Log Slide-over Drawer */}
      <ContactLogDrawer
        sponsor={activeLogSponsor}
        currentUser={effectiveUser ?? user}
        permissions={permissions}
        revealedSponsorIds={revealedSponsorIds}
        onRevealSponsorContact={handleRevealSponsorContact}
        documents={activeLogSponsorDocuments}
        reportStatus={activeLogSponsorReportStatus}
        onGenerateReport={(s) => setReportingSponsor(s)}
        onOpenDocumentUpload={(s) =>
          setDocUploadState({ open: true, sponsor: s, reuploadDoc: null })
        }
        onOpenDocumentReupload={(doc) =>
          setDocUploadState({ open: true, reuploadDoc: doc })
        }
        onPreviewDocument={(doc) => setPreviewingDoc(doc)}
        onDocumentDeleted={(doc) =>
          setNoticeMessage(`Deleted "${doc.title}" from ${doc.sponsorName}.`)
        }
        onClose={() => setActiveLogSponsorId(null)}
        onAddLog={handleAddContactLog}
        onUpdateLog={handleUpdateContactLog}
        onDeleteLog={handleDeleteContactLog}
        onEditSponsor={(sponsor) => {
          setActiveLogSponsorId(null);
          handleOpenEdit(sponsor);
        }}
      />

      {/* Document Upload & Preview Modals */}
      <DocumentUploadModal
        open={docUploadState.open}
        sponsors={sponsors}
        events={distinctEvents}
        cycles={mentorshipSettings.cycles}
        activeCycle={mentorshipSettings.activeCycle}
        currentUser={effectiveUser ?? user}
        permissions={permissions}
        initialSponsor={docUploadState.sponsor}
        initialDocType={docUploadState.docType}
        reuploadingDoc={docUploadState.reuploadDoc}
        onUploaded={(doc, isNewVersion) =>
          setNoticeMessage(
            isNewVersion
              ? `Uploaded v${doc.currentVersion.versionNumber} of "${doc.title}".`
              : `Uploaded "${doc.title}" for ${doc.sponsorName}.`
          )
        }
        onClose={() => setDocUploadState({ open: false })}
      />

      <DocumentPreviewModal
        doc={previewingDoc}
        currentUser={effectiveUser ?? user}
        canUploadNewVersion={
          previewingDoc ? permissions.canUploadDocumentType(previewingDoc.type) : false
        }
        onRequestNewVersion={(doc) =>
          setDocUploadState({ open: true, reuploadDoc: doc })
        }
        onClose={() => setPreviewingDoc(null)}
      />

      {/* Sponsor Impact Report & Bulk Export Modals */}
      <SponsorReportModal
        sponsor={reportingSponsor}
        allSponsors={sponsors}
        eventTargets={eventTargets}
        cycles={mentorshipSettings.cycles}
        activeCycle={mentorshipSettings.activeCycle}
        currentUser={effectiveUser ?? user}
        permissions={permissions}
        onSaved={(saved) =>
          setNoticeMessage(
            `Saved impact report for ${saved.sponsorName} (${saved.status}).`
          )
        }
        onClose={() => setReportingSponsor(null)}
      />

      <BulkReportsModal
        open={bulkReportsOpen}
        sponsors={sponsors}
        eventTargets={eventTargets}
        cycles={mentorshipSettings.cycles}
        activeCycle={mentorshipSettings.activeCycle}
        onExported={(count, cycle) =>
          setNoticeMessage(`Exported ${count} sponsor impact reports (${cycle}) as ZIP.`)
        }
        onClose={() => setBulkReportsOpen(false)}
      />

      <EmailPreviewModal
        preview={emailPreview}
        onClose={() => setEmailPreview(null)}
      />

      {/* Delete Sponsor Confirmation */}
      <ConfirmDialog
        open={deletingSponsor !== null}
        title="Delete sponsor?"
        description={
          deletingSponsor
            ? `This will permanently remove ${deletingSponsor.companyName} and its ${deletingSponsor.contactLogs.length} contact log entries.`
            : ''
        }
        confirmLabel="Delete sponsor"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingSponsor(null)}
      />

      {/* Sponsor CSV Import Modal */}
      <CsvImportModal
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        onImport={handleBulkImport}
      />

      {/* Mentorship Modals & Drawers */}
      <PersonFormModal
        open={personFormOpen}
        initialPerson={editingPerson}
        activeCycle={mentorshipSettings.activeCycle}
        cycles={mentorshipSettings.cycles}
        onSave={handleSavePerson}
        onClose={() => setPersonFormOpen(false)}
      />

      <PersonDetailDrawer
        person={activePersonDrawer}
        pairings={mentorshipPairings}
        allPeople={mentorshipPeople}
        canManage={permissions.canManageMentorship}
        canViewPersonalDetails={permissions.canViewMentorshipPersonalDetails}
        canMaskPersonalDetails={permissions.canMaskPersonalDetails}
        isContactRevealed={
          activePersonDrawer ? revealedPersonIds.has(activePersonDrawer.id) : false
        }
        onRevealContact={handleRevealPersonContact}
        canDeletePersonData={permissions.canDeletePersonData}
        isCycleArchived={
          activePersonDrawer
            ? (mentorshipSettings.archivedCycles ?? []).includes(activePersonDrawer.cycle)
            : false
        }
        isPortalRegistered={
          activePersonDrawer
            ? registeredEmails.includes(activePersonDrawer.email.trim().toLowerCase())
            : false
        }
        isInvited={
          activePersonDrawer ? pendingInvitePersonIds.includes(activePersonDrawer.id) : false
        }
        onClose={() => setActivePersonDrawerId(null)}
        onEdit={(person) => {
          setActivePersonDrawerId(null);
          setEditingPerson(person);
          setPersonFormOpen(true);
        }}
        onDelete={(person) => {
          setActivePersonDrawerId(null);
          setDeletingPerson(person);
        }}
        onDeletePersonData={handleDeletePersonPersonalData}
        onInvite={(person) => {
          setActivePersonDrawerId(null);
          setInvitingPerson(person);
        }}
        onOpenPairings={() => handleNavigate('mentorship-pairings')}
      />

      <InviteParticipantModal
        person={invitingPerson}
        onCreateInvite={async (params) => {
          const invite = await createMentorshipInvite(params);
          refreshInviteMetadata();
          setNoticeMessage(`Generated portal invite link for ${params.fullName}.`);
          return invite;
        }}
        onClose={() => setInvitingPerson(null)}
      />

      <PairingFormModal
        open={pairingFormOpen}
        initialPairing={editingPairing}
        prefillMatch={prefillMatch}
        people={mentorshipPeople}
        applications={mentorshipApplications}
        pairings={mentorshipPairings}
        activeCycle={mentorshipSettings.activeCycle}
        maxMenteesPerMentor={mentorshipSettings.maxMenteesPerMentor}
        onSave={handleSavePairing}
        onClose={() => {
          setPairingFormOpen(false);
          setPrefillMatch(null);
        }}
      />

      <ApplicationDetailDrawer
        application={activeApplicationDrawer}
        linkedPerson={activeApplicationLinkedPerson}
        canManage={permissions.canManageMentorship}
        canViewPersonalDetails={permissions.canViewMentorshipPersonalDetails}
        canMaskPersonalDetails={permissions.canMaskPersonalDetails}
        isContactRevealed={
          activeApplicationDrawer
            ? revealedApplicationIds.has(activeApplicationDrawer.id)
            : false
        }
        onRevealContact={handleRevealApplicationContact}
        isCycleArchived={
          activeApplicationDrawer
            ? (mentorshipSettings.archivedCycles ?? []).includes(activeApplicationDrawer.cycle)
            : false
        }
        isPortalRegistered={
          activeApplicationLinkedPerson
            ? registeredEmails.includes(
                activeApplicationLinkedPerson.email.trim().toLowerCase()
              )
            : false
        }
        isInvited={
          activeApplicationLinkedPerson
            ? pendingInvitePersonIds.includes(activeApplicationLinkedPerson.id)
            : false
        }
        reviewerName={user.displayName}
        onClose={() => setActiveApplicationDrawerId(null)}
        onUpdateReview={handleUpdateApplicationReview}
        onInviteApprovedPerson={(person) => {
          setActiveApplicationDrawerId(null);
          setInvitingPerson(person);
        }}
      />

      <CodeOfConductModal
        open={codeOfConductModalOpen}
        codeOfConduct={mentorshipSettings.codeOfConduct}
        canEdit={permissions.canManageMentorshipSettings}
        onSave={handleSaveCodeOfConduct}
        onClose={() => setCodeOfConductModalOpen(false)}
      />

      <CheckInFormModal
        open={checkInFormOpen}
        initialCheckIn={editingCheckIn}
        defaultPairingId={defaultCheckInPairingId}
        pairings={mentorshipPairings}
        people={mentorshipPeople}
        activeCycle={mentorshipSettings.activeCycle}
        currentUserName={user.displayName}
        currentUserUid={user.uid}
        onSave={handleSaveCheckIn}
        onClose={() => setCheckInFormOpen(false)}
      />

      <MentorshipCsvImportModal
        open={mentorshipCsvModal.open}
        kind={mentorshipCsvModal.kind}
        activeCycle={mentorshipSettings.activeCycle}
        people={mentorshipPeople}
        onClose={() => setMentorshipCsvModal((prev) => ({ ...prev, open: false }))}
        onImportPeople={handleImportPeopleCsv}
        onImportPairings={handleImportPairingsCsv}
      />

      <MentorshipApplicationModal
        open={publicFormOpen}
        activeCycle={mentorshipSettings.activeCycle}
        onClose={() => setPublicFormOpen(false)}
        onSubmitted={(receipt) =>
          setNoticeMessage(`Received ${receipt.role} application from ${receipt.fullName}.`)
        }
      />

      <ConfirmDialog
        open={deletingPerson !== null}
        title="Delete participant?"
        description={
          deletingPerson
            ? `This will remove ${deletingPerson.fullName} from Mentorship (${deletingPerson.cycle}) and update any linked pairings.`
            : ''
        }
        confirmLabel="Delete person"
        onConfirm={() => void handleConfirmDeletePerson()}
        onCancel={() => setDeletingPerson(null)}
      />

      <ConfirmDialog
        open={deletingPairing !== null}
        title="Delete pairing?"
        description="This will remove the pairing and its check-in history from this browser."
        confirmLabel="Delete pairing"
        onConfirm={() => void handleConfirmDeletePairing()}
        onCancel={() => setDeletingPairing(null)}
      />

      <ConfirmDialog
        open={deletingCheckIn !== null}
        title="Delete check-in?"
        description="This check-in entry will be permanently removed."
        confirmLabel="Delete check-in"
        onConfirm={() => void handleConfirmDeleteCheckIn()}
        onCancel={() => setDeletingCheckIn(null)}
      />

      <MentorshipImpactReportModal
        open={impactReportOpen}
        cycles={mentorshipSettings.cycles}
        activeCycle={mentorshipSettings.activeCycle}
        currentUser={effectiveUser ?? user}
        canEditReportCopy={permissions.canManageMentorshipImpactReport}
        onClose={() => setImpactReportOpen(false)}
      />

      <ReMatchRequestModal
        open={reMatchTargetPairing !== null}
        pairingId={reMatchTargetPairing?.id ?? ''}
        pairingLabel={
          reMatchTargetPairing
            ? (() => {
                const map = new Map(mentorshipPeople.map((p) => [p.id, p]));
                const lbl = formatPairingLabel(reMatchTargetPairing, map);
                return `${lbl.mentorName} × ${lbl.menteeNames.join(', ') || 'Mentee'}`;
              })()
            : ''
        }
        cycle={reMatchTargetPairing?.cycle ?? mentorshipSettings.activeCycle}
        onSubmit={handleSubmitCommitteeReMatch}
        onClose={() => setReMatchTargetPairing(null)}
      />

      <OnboardingChecklistModal
        open={checklistOpen}
        user={effectiveUser ?? user}
        onNavigateRoute={(route) => handleNavigate(route as AppRoute)}
        onClose={() => setChecklistOpen(false)}
      />

      <FloatingFeedbackWidget
        currentUser={effectiveUser ?? user}
        currentPath={COMMITTEE_ROUTE_TO_PATH[activeRoute]}
      />
    </AppShell>
  );
}

function AuthenticatedRouter({
  privacyNotice,
  onOpenPrivacyNotice,
}: {
  privacyNotice: PrivacyNoticeConfig;
  onOpenPrivacyNotice: () => void;
}) {
  const { user, signOut } = useAuth();
  const [previewRole, setPreviewRole] = useState<PreviewRoleOption>('none');
  const [consentsList, setConsentsList] = useState<UserConsentRecord[]>([]);

  useEffect(() => {
    return privacyRepository.subscribeConsents(setConsentsList);
  }, []);

  if (!user) return null;

  const ownConsent = consentsList.find((c) => c.uid === user.uid) ?? null;
  const needsConsentGate =
    !ownConsent || ownConsent.noticeVersion.trim() !== privacyNotice.version.trim();

  if (needsConsentGate) {
    return (
      <ConsentGateScreen
        user={user}
        notice={privacyNotice}
        previousAcceptedVersion={ownConsent?.noticeVersion}
        onOpenPrivacyNotice={onOpenPrivacyNotice}
        onAccept={async (options) => {
          await privacyRepository.saveUserConsent(user, options);
        }}
        onSignOut={() => void signOut()}
      />
    );
  }

  // Enforce strict data & route isolation: Mentor and Mentee accounts NEVER mount CommitteeWorkspace
  if (isParticipantRole(user.role)) {
    return (
      <MentorshipPortalWorkspace
        actor={user}
        onOpenPrivacyNotice={onOpenPrivacyNotice}
      />
    );
  }

  // Chairperson previewing Mentor or Mentee portal sees exact self-service experience using seeded sample records
  if (user.role === 'Chairperson' && (previewRole === 'Mentor' || previewRole === 'Mentee')) {
    const sampleActor: AuthUser =
      previewRole === 'Mentor'
        ? {
            uid: 'uid_sample_mentor_nomsa',
            email: 'nomsa.dlamini.sample@example.invalid',
            displayName: 'Nomsa Dlamini (Sample)',
            role: 'Mentor',
            linkedPersonId: 'mper_sample_mentor_1',
            createdAt: user.createdAt,
          }
        : {
            uid: 'uid_sample_mentee_ayanda',
            email: 'ayanda.sithole.sample@example.invalid',
            displayName: 'Ayanda Sithole (Sample)',
            role: 'Mentee',
            linkedPersonId: 'mper_sample_mentee_1',
            createdAt: user.createdAt,
          };

    return (
      <MentorshipPortalWorkspace
        actor={sampleActor}
        isPreview
        onExitPreview={() => setPreviewRole('none')}
        onOpenPrivacyNotice={onOpenPrivacyNotice}
      />
    );
  }

  return (
    <CommitteeWorkspace
      previewRole={previewRole}
      onChangePreviewRole={setPreviewRole}
      privacyNotice={privacyNotice}
      ownConsent={ownConsent}
      onOpenPrivacyNotice={onOpenPrivacyNotice}
    />
  );
}

function isPublicApplyLocation(): boolean {
  try {
    const path = getEffectivePathname();
    if (path === '/application' || path === '/apply') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('apply') === '1';
  } catch {
    return false;
  }
}

function isPublicPrivacyLocation(): boolean {
  try {
    return getEffectivePathname() === '/privacy';
  } catch {
    return false;
  }
}

function normalizeUnauthenticatedLocation(): void {
  try {
    if (isPublicApplyLocation()) {
      if (
        window.location.pathname !== '/application' ||
        window.location.search.includes('apply=') ||
        window.location.hash.startsWith('#/')
      ) {
        window.history.replaceState({}, '', '/application');
      }
      return;
    }
    if (isPublicPrivacyLocation()) {
      if (window.location.pathname !== '/privacy' || window.location.hash.startsWith('#/')) {
        window.history.replaceState({}, '', '/privacy');
      }
      return;
    }
    const path = getEffectivePathname();
    const params = new URLSearchParams(window.location.search);
    const hasInvite =
      path === '/invite' ||
      Boolean(params.get('token')) ||
      Boolean(params.get('invite')) ||
      window.location.hash.toLowerCase().includes('invite=') ||
      window.location.hash.toLowerCase().includes('token=');
    if (!hasInvite && (window.location.pathname !== '/' || window.location.hash.startsWith('#/'))) {
      window.history.replaceState({}, '', '/');
    }
  } catch {
    // ignore history errors
  }
}

function AppGate() {
  const { user, authReady } = useAuth();
  const [publicApplyMode, setPublicApplyMode] = useState<boolean>(() => isPublicApplyLocation());
  const [publicPrivacyPageMode, setPublicPrivacyPageMode] = useState<boolean>(() =>
    isPublicPrivacyLocation()
  );
  const [privacyNotice, setPrivacyNotice] = useState<PrivacyNoticeConfig>(() =>
    privacyRepository.getPrivacyNotice()
  );
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  useEffect(() => {
    const unsubNotice = privacyRepository.subscribePrivacyNotice(setPrivacyNotice);
    const sync = () => {
      const nextApply = isPublicApplyLocation();
      const nextPrivacy = isPublicPrivacyLocation();
      setPublicApplyMode(nextApply);
      setPublicPrivacyPageMode(nextPrivacy);
      if (nextPrivacy && user) {
        setPrivacyModalOpen(true);
      } else if (!user) {
        normalizeUnauthenticatedLocation();
      }
    };
    if (authReady && !user) {
      normalizeUnauthenticatedLocation();
    }
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      unsubNotice();
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [user, authReady]);

  const openPrivacyModal = () => setPrivacyModalOpen(true);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF5F7] flex items-center justify-center p-6">
        <div className="space-y-1.5 text-center rounded-2xl border border-[#EFE2E8] bg-white px-8 py-6 shadow-[0_12px_32px_-16px_rgba(140,45,85,0.1)]">
          <p className="font-display text-base font-semibold text-[#171315]">
            WIM Sponsor Tracker
          </p>
          <p className="text-xs text-[#73666B]">Loading workspace...</p>
        </div>
      </div>
    );
  }

  let view: React.ReactNode;
  if (user) {
    view = (
      <AuthenticatedRouter
        privacyNotice={privacyNotice}
        onOpenPrivacyNotice={openPrivacyModal}
      />
    );
  } else if (publicPrivacyPageMode) {
    view = (
      <PrivacyNoticePage
        notice={privacyNotice}
        mode="page"
        onClose={() => {
          setPublicPrivacyPageMode(false);
          navigateToPath('/', true);
        }}
      />
    );
  } else if (publicApplyMode) {
    view = (
      <PublicApplicationPage
        onOpenPrivacy={openPrivacyModal}
        onBack={() => {
          setPublicApplyMode(false);
          navigateToPath('/', true);
        }}
      />
    );
  } else {
    view = (
      <AuthPage
        onOpenPrivacy={openPrivacyModal}
        noticeVersion={privacyNotice.version}
      />
    );
  }

  return (
    <>
      {view}
      {privacyModalOpen && (
        <PrivacyNoticePage
          notice={privacyNotice}
          mode="modal"
          onClose={() => {
            setPrivacyModalOpen(false);
            if (isPublicPrivacyLocation()) {
              setPublicPrivacyPageMode(false);
              navigateToPath('/', true);
            }
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
