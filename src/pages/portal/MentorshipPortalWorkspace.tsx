import { useEffect, useMemo, useState } from 'react';
import { FloatingFeedbackWidget } from '../../components/feedback/FloatingFeedbackWidget';
import { MentorshipSurveyModal } from '../../components/mentorship/MentorshipSurveyModal';
import { ReMatchRequestModal } from '../../components/mentorship/ReMatchRequestModal';
import { EmailPreviewModal } from '../../components/notifications/EmailPreviewModal';
import {
  MentorshipPortalShell,
  PortalRoute,
} from '../../components/portal/MentorshipPortalShell';
import { MyDataPrivacyView } from '../../components/privacy/MyDataPrivacyView';
import { useAuth } from '../../context/AuthContext';
import { helpService } from '../../services/helpService';
import { mentorshipRepository } from '../../services/mentorshipRepository';
import { notificationService } from '../../services/notificationService';
import { privacyRepository } from '../../services/privacyRepository';
import { AuthUser } from '../../types/auth';
import {
  CheckInChannel,
  DEFAULT_MENTORSHIP_CYCLES,
  OwnProfileUpdateInput,
  ScopedPortalData,
} from '../../types/mentorship';
import { AppNotification, EmailDispatchPreview } from '../../types/notification';
import { DataSubjectRequest, PrivacyNoticeConfig, UserConsentRecord } from '../../types/privacy';
import { getEffectivePathname } from '../../utils/navigation';
import { NotificationSettingsPage } from '../NotificationSettingsPage';
import { PrivacyNoticePage } from '../PrivacyNoticePage';
import { PortalCheckInPage } from './PortalCheckInPage';
import { PortalHistoryPage } from './PortalHistoryPage';
import { PortalMyPairingPage } from './PortalMyPairingPage';
import { PortalProfilePage } from './PortalProfilePage';
import { PortalQuickGuidePage } from './PortalQuickGuidePage';

interface MentorshipPortalWorkspaceProps {
  actor: AuthUser;
  isPreview?: boolean;
  onExitPreview?: () => void;
  onOpenPrivacyNotice?: () => void;
}

const PATH_TO_PORTAL_ROUTE: Record<string, PortalRoute> = {
  '/portal/pairing': 'portal-pairing',
  '/portal/checkin': 'portal-checkin',
  '/portal/history': 'portal-history',
  '/portal/profile': 'portal-profile',
  '/portal/guide': 'portal-guide',
  '/portal/my-data': 'portal-mydata',
  '/portal/notifications': 'portal-notifications',
};

const PORTAL_ROUTE_TO_PATH: Record<PortalRoute, string> = {
  'portal-pairing': '/portal/pairing',
  'portal-checkin': '/portal/checkin',
  'portal-history': '/portal/history',
  'portal-profile': '/portal/profile',
  'portal-guide': '/portal/guide',
  'portal-mydata': '/portal/my-data',
  'portal-notifications': '/portal/notifications',
};

function resolvePortalRouteOrRedirect(actorUid: string, isPreview: boolean): PortalRoute {
  const path = getEffectivePathname();
  const matched = PATH_TO_PORTAL_ROUTE[path];
  if (matched) {
    const targetPath = PORTAL_ROUTE_TO_PATH[matched];
    if (window.location.hash.startsWith('#/') || window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }
    return matched;
  }
  const initialRoute: PortalRoute =
    !isPreview && !helpService.hasSeenPortalQuickGuide(actorUid)
      ? 'portal-guide'
      : 'portal-pairing';
  // Enforce route isolation: redirect any committee or invalid URL directly to portal home/guide
  window.history.replaceState({}, '', PORTAL_ROUTE_TO_PATH[initialRoute]);
  return initialRoute;
}

export function MentorshipPortalWorkspace({
  actor,
  isPreview = false,
  onExitPreview,
  onOpenPrivacyNotice,
}: MentorshipPortalWorkspaceProps) {
  const { updateProfile, signOut } = useAuth();
  const [activeRoute, setActiveRoute] = useState<PortalRoute>(() =>
    resolvePortalRouteOrRedirect(actor.uid, isPreview)
  );
  const [localPrivacyModalOpen, setLocalPrivacyModalOpen] = useState(false);
  const [reMatchModalOpen, setReMatchModalOpen] = useState(false);
  const [surveyModalOpen, setSurveyModalOpen] = useState(false);
  const [notifTick, setNotifTick] = useState(0);
  const [emailPreview, setEmailPreview] = useState<EmailDispatchPreview | null>(null);

  const [privacyNotice, setPrivacyNotice] = useState<PrivacyNoticeConfig>(() =>
    privacyRepository.getPrivacyNotice()
  );
  const [consentRecord, setConsentRecord] = useState<UserConsentRecord | null>(() =>
    privacyRepository.getConsentForUser(actor.uid)
  );
  const [ownRequests, setOwnRequests] = useState<DataSubjectRequest[]>([]);

  const [portalData, setPortalData] = useState<ScopedPortalData>({
    person: null,
    pairing: null,
    previousLinkedPairings: [],
    partners: [],
    checkIns: [],
    ownReMatchRequests: [],
    ownSurveys: [],
    settings: {
      cycles: [...DEFAULT_MENTORSHIP_CYCLES],
      archivedCycles: ['2024/25'],
      activeCycle: DEFAULT_MENTORSHIP_CYCLES[0],
      maxMenteesPerMentor: 2,
      overdueDaysThreshold: 30,
      eligibility: {
        minStudentMentorYear: 3,
        minIndustryMentorYearsExperience: 2,
        minCheckInsPerTerm: 2,
      },
      codeOfConduct: {
        version: 'v1.0 (2026/27)',
        text: '',
        updatedAt: '2026-02-01T09:00:00.000Z',
        updatedBy: 'WIM Chairperson (Sample)',
      },
    },
  });

  // Subscribe ONLY to scoped user/pairing data — never to committee sponsors, diary, or other pairings
  useEffect(() => {
    return mentorshipRepository.subscribeScopedPortalData(actor, setPortalData);
  }, [actor]);

  // Mark quick guide as seen once viewed by real participant
  useEffect(() => {
    if (!isPreview && activeRoute === 'portal-guide') {
      helpService.markPortalQuickGuideSeen(actor.uid);
    }
  }, [actor.uid, activeRoute, isPreview]);

  useEffect(() => {
    const unsubNotice = privacyRepository.subscribePrivacyNotice(setPrivacyNotice);
    const unsubConsents = privacyRepository.subscribeConsents((records) => {
      setConsentRecord(records.find((r) => r.uid === actor.uid) ?? null);
    });
    const unsubRequests = privacyRepository.subscribeOwnRequests(actor, setOwnRequests);
    const unsubNotifs = notificationService.subscribe(() => setNotifTick((t) => t + 1));
    return () => {
      unsubNotice();
      unsubConsents();
      unsubRequests();
      unsubNotifs();
    };
  }, [actor]);

  // Enforce route redirect if user navigates via direct URL or browser hash/popstate
  useEffect(() => {
    const syncUrl = () => {
      const path = getEffectivePathname();
      const matched = PATH_TO_PORTAL_ROUTE[path];
      if (matched) {
        setActiveRoute(matched);
      } else {
        setActiveRoute('portal-pairing');
        window.history.replaceState({}, '', PORTAL_ROUTE_TO_PATH['portal-pairing']);
      }
    };
    window.addEventListener('hashchange', syncUrl);
    window.addEventListener('popstate', syncUrl);
    return () => {
      window.removeEventListener('hashchange', syncUrl);
      window.removeEventListener('popstate', syncUrl);
    };
  }, []);

  const navigate = (route: PortalRoute) => {
    if (!isPreview && activeRoute === 'portal-guide') {
      helpService.markPortalQuickGuideSeen(actor.uid);
    }
    setActiveRoute(route);
    window.history.pushState({}, '', PORTAL_ROUTE_TO_PATH[route]);
  };

  const handleOpenPrivacy = () => {
    if (onOpenPrivacyNotice) {
      onOpenPrivacyNotice();
    } else {
      setLocalPrivacyModalOpen(true);
    }
  };

  const handleSubmitCheckIn = async (input: {
    date: string;
    channel: CheckInChannel;
    rating: 1 | 2 | 3 | 4 | 5;
    note: string;
    issueFlagged: boolean;
    nextCheckInDate: string;
  }) => {
    return mentorshipRepository.createScopedCheckIn(actor, input);
  };

  const handleSaveProfile = async (updates: OwnProfileUpdateInput) => {
    const updatedPerson = await mentorshipRepository.updateOwnProfile(actor, updates);
    if (!isPreview) {
      await updateProfile({
        displayName: updatedPerson.fullName,
        email: updatedPerson.email,
      });
    }
  };

  const portalNotifications = useMemo(
    () =>
      notificationService.getNotificationsForParticipant(actor, {
        person: portalData.person,
        pairing: portalData.pairing,
        checkIns: portalData.checkIns,
        settings: portalData.settings,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actor, portalData, notifTick]
  );

  const notificationReadIds = useMemo(
    () => notificationService.getReadIds(actor.uid),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actor.uid, notifTick]
  );

  const handleNavigateNotificationTarget = (notif: AppNotification) => {
    const validTargets: PortalRoute[] = [
      'portal-pairing',
      'portal-checkin',
      'portal-history',
      'portal-profile',
      'portal-guide',
      'portal-mydata',
      'portal-notifications',
    ];
    if (notif.targetRoute && validTargets.includes(notif.targetRoute as PortalRoute)) {
      navigate(notif.targetRoute as PortalRoute);
    }
  };

  const pairingLabelForModal = useMemo(() => {
    if (!portalData.pairing) return 'Current mentorship pairing';
    if (portalData.partners.length === 0) return `Pairing (${portalData.pairing.cycle})`;
    return `${portalData.partners.map((p) => p.fullName).join(', ')} (${portalData.pairing.cycle})`;
  }, [portalData.pairing, portalData.partners]);

  const activeCycleSurvey = useMemo(() => {
    const cycle = portalData.pairing?.cycle ?? portalData.settings.activeCycle;
    return portalData.ownSurveys.find((s) => s.cycle === cycle) ?? null;
  }, [portalData.ownSurveys, portalData.pairing?.cycle, portalData.settings.activeCycle]);

  return (
    <MentorshipPortalShell
      activeRoute={activeRoute}
      onNavigate={navigate}
      user={actor}
      onSignOut={() => void signOut()}
      onExitPreview={isPreview ? onExitPreview : undefined}
      onOpenPrivacyNotice={handleOpenPrivacy}
      privacyNoticeVersion={privacyNotice.version}
      notifications={portalNotifications}
      notificationReadIds={notificationReadIds}
      onMarkNotificationRead={(id) => void notificationService.markAsRead(actor.uid, id)}
      onMarkAllNotificationsRead={(ids) => void notificationService.markAllAsRead(actor.uid, ids)}
      onNavigateNotificationTarget={handleNavigateNotificationTarget}
      onPreviewNotificationEmail={(notif) =>
        setEmailPreview(notificationService.buildEmailPreview(notif, actor))
      }
    >
      {activeRoute === 'portal-pairing' && (
        <PortalMyPairingPage
          data={portalData}
          onGoToCheckIn={() => navigate('portal-checkin')}
          onGoToProfile={() => navigate('portal-profile')}
          onOpenReMatchModal={() => setReMatchModalOpen(true)}
          onOpenSurveyModal={() => setSurveyModalOpen(true)}
          onOpenQuickGuide={() => navigate('portal-guide')}
        />
      )}

      {activeRoute === 'portal-checkin' && (
        <PortalCheckInPage
          data={portalData}
          onSubmitCheckIn={handleSubmitCheckIn}
          onGoToHistory={() => navigate('portal-history')}
        />
      )}

      {activeRoute === 'portal-history' && (
        <PortalHistoryPage
          data={portalData}
          onGoToCheckIn={() => navigate('portal-checkin')}
        />
      )}

      {activeRoute === 'portal-profile' && (
        <PortalProfilePage person={portalData.person} onSaveProfile={handleSaveProfile} />
      )}

      {activeRoute === 'portal-guide' && (
        <PortalQuickGuidePage
          codeOfConduct={portalData.settings.codeOfConduct}
          onGoToPairing={() => navigate('portal-pairing')}
          onGoToCheckIn={() => navigate('portal-checkin')}
          onOpenPrivacyNotice={handleOpenPrivacy}
        />
      )}

      {activeRoute === 'portal-mydata' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-bold text-[#1A1618] tracking-tight">My data &amp; privacy</h1>
            <p className="text-xs text-[#6B5A62] mt-1">
              Download your personal mentorship records, manage optional consent, or submit a
              POPIA correction or deletion request.
            </p>
          </div>
          <MyDataPrivacyView
            user={actor}
            consent={consentRecord}
            notice={privacyNotice}
            ownRequests={ownRequests}
            onOpenPrivacyNotice={handleOpenPrivacy}
          />
        </div>
      )}

      {activeRoute === 'portal-notifications' && (
        <NotificationSettingsPage
          currentUser={actor}
          userConsent={consentRecord}
          onOpenPrivacySettings={() => navigate('portal-mydata')}
        />
      )}

      {localPrivacyModalOpen && (
        <PrivacyNoticePage
          notice={privacyNotice}
          mode="modal"
          onClose={() => setLocalPrivacyModalOpen(false)}
        />
      )}

      <ReMatchRequestModal
        open={reMatchModalOpen && Boolean(portalData.pairing)}
        pairingId={portalData.pairing?.id ?? ''}
        pairingLabel={pairingLabelForModal}
        cycle={portalData.pairing?.cycle ?? portalData.settings.activeCycle}
        onSubmit={async (input) => {
          await mentorshipRepository.submitReMatchRequest(actor, input);
        }}
        onClose={() => setReMatchModalOpen(false)}
      />

      <MentorshipSurveyModal
        open={surveyModalOpen}
        cycle={portalData.pairing?.cycle ?? portalData.settings.activeCycle}
        existingSurvey={activeCycleSurvey}
        onSubmit={async (input) => {
          await mentorshipRepository.submitOwnSurvey(actor, input);
        }}
        onClose={() => setSurveyModalOpen(false)}
      />

      <EmailPreviewModal preview={emailPreview} onClose={() => setEmailPreview(null)} />

      <FloatingFeedbackWidget
        currentUser={actor}
        currentPath={PORTAL_ROUTE_TO_PATH[activeRoute]}
        portalOffset
      />
    </MentorshipPortalShell>
  );
}
