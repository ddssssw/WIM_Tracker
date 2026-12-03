import React, { useState } from 'react';
import {
  Archive,
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Eye,
  FileArchive,
  FileText,
  HeartHandshake,
  HelpCircle,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AuthUser, getRoleAccessLabel } from '../types/auth';
import { AppNotification } from '../types/notification';
import { RolePermissions } from '../utils/permissions';
import { NotificationBell } from './notifications/NotificationBell';
import { PrivacyFooter } from './privacy/PrivacyFooter';
import { WimLogo } from './WimLogo';

export type PreviewRoleOption =
  | 'none'
  | 'Treasurer'
  | 'Sponsorship Officer'
  | 'Mentorship Lead'
  | 'Committee'
  | 'Mentor'
  | 'Mentee';

export type AppRoute =
  | 'dashboard'
  | 'diary'
  | 'sponsors'
  | 'followups'
  | 'events'
  | 'documents'
  | 'renewals'
  | 'mentorship-overview'
  | 'mentorship-applications'
  | 'mentorship-people'
  | 'mentorship-pairings'
  | 'mentorship-checkins'
  | 'my-privacy'
  | 'privacy-requests'
  | 'retention-review'
  | 'notification-settings'
  | 'help'
  | 'feedback'
  | 'settings';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: AuthUser;
  permissions: RolePermissions;
  isRealChairperson: boolean;
  previewRole: PreviewRoleOption;
  onChangePreviewRole: (role: PreviewRoleOption) => void;
  onSignOut: () => void;
  onAddSponsor: () => void;
  onMentorshipPrimaryAction?: () => void;
  onOpenPrivacyNotice: () => void;
  privacyNoticeVersion?: string;
  dueFollowUpCount: number;
  openTaskCount: number;
  overdueCheckInCount: number;
  pendingApplicationCount?: number;
  openPrivacyRequestCount?: number;
  retentionCandidateCount?: number;
  missingDocsCount?: number;
  renewalsDueCount?: number;
  openFeedbackCount?: number;
  notifications?: AppNotification[];
  notificationReadIds?: Set<string>;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: (ids: string[]) => void;
  onNavigateNotificationTarget?: (notification: AppNotification) => void;
  onPreviewNotificationEmail?: (notification: AppNotification) => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Overview',
  diary: 'Office diary',
  sponsors: 'Sponsors',
  followups: 'Follow-ups',
  events: 'Events',
  documents: 'Documents',
  renewals: 'Renewals',
  'mentorship-overview': 'Mentorship overview',
  'mentorship-applications': 'Mentorship applications',
  'mentorship-people': 'Mentorship people',
  'mentorship-pairings': 'Mentorship pairings',
  'mentorship-checkins': 'Mentorship check-ins',
  'my-privacy': 'My privacy & data',
  'privacy-requests': 'Privacy requests',
  'retention-review': 'Retention review',
  'notification-settings': 'Notification preferences',
  help: 'Committee Help & Handover',
  feedback: 'Feedback Inbox',
  settings: 'Settings',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({
  activeRoute,
  onNavigate,
  user,
  permissions,
  isRealChairperson,
  previewRole,
  onChangePreviewRole,
  onSignOut,
  onAddSponsor,
  onMentorshipPrimaryAction,
  onOpenPrivacyNotice,
  privacyNoticeVersion,
  dueFollowUpCount,
  openTaskCount,
  overdueCheckInCount,
  pendingApplicationCount = 0,
  openPrivacyRequestCount = 0,
  retentionCandidateCount = 0,
  missingDocsCount = 0,
  renewalsDueCount = 0,
  openFeedbackCount = 0,
  notifications = [],
  notificationReadIds = new Set<string>(),
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateNotificationTarget,
  onPreviewNotificationEmail,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryNavItems: Array<{
    id: AppRoute;
    label: string;
    Icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Overview', Icon: LayoutDashboard },
    {
      id: 'diary',
      label: permissions.canManageDiary ? 'Office diary' : 'Updates',
      Icon: BookOpen,
      count: permissions.canManageDiary && openTaskCount > 0 ? openTaskCount : undefined,
    },
    { id: 'sponsors', label: 'Sponsors', Icon: Building2 },
    ...(permissions.canViewFollowUps
      ? [
          {
            id: 'followups' as AppRoute,
            label: 'Follow-ups',
            Icon: CalendarClock,
            count: dueFollowUpCount > 0 ? dueFollowUpCount : undefined,
          },
        ]
      : []),
    { id: 'events', label: 'Events', Icon: CalendarDays },
    ...(permissions.canViewDocuments
      ? [
          {
            id: 'documents' as AppRoute,
            label: 'Documents',
            Icon: FileArchive,
            count: missingDocsCount > 0 ? missingDocsCount : undefined,
          },
        ]
      : []),
    ...(permissions.canViewRenewals
      ? [
          {
            id: 'renewals' as AppRoute,
            label: 'Renewals',
            Icon: RefreshCw,
            count: renewalsDueCount > 0 ? renewalsDueCount : undefined,
          },
        ]
      : []),
  ];

  const mentorshipNavItems: Array<{
    id: AppRoute;
    label: string;
    Icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'mentorship-overview', label: 'Overview', Icon: HeartHandshake },
    {
      id: 'mentorship-applications',
      label: 'Applications',
      Icon: FileText,
      count: pendingApplicationCount > 0 ? pendingApplicationCount : undefined,
    },
    { id: 'mentorship-people', label: 'People', Icon: Users },
    { id: 'mentorship-pairings', label: 'Pairings', Icon: Link2 },
    {
      id: 'mentorship-checkins',
      label: 'Check-ins',
      Icon: ClipboardCheck,
      count: overdueCheckInCount > 0 ? overdueCheckInCount : undefined,
    },
  ];

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const isPreviewing = isRealChairperson && previewRole !== 'none';
  const accessLabel = isPreviewing
    ? `${previewRole} (Preview)`
    : getRoleAccessLabel(user.role);

  const isMentorshipRoute = activeRoute.startsWith('mentorship-');
  const isPrivacyGovernanceRoute =
    activeRoute === 'my-privacy' ||
    activeRoute === 'privacy-requests' ||
    activeRoute === 'retention-review' ||
    activeRoute === 'notification-settings' ||
    activeRoute === 'help' ||
    activeRoute === 'feedback' ||
    activeRoute === 'settings';

  const mentorshipActionLabel =
    activeRoute === 'mentorship-people'
      ? 'Add person'
      : activeRoute === 'mentorship-pairings'
        ? 'New pairing'
        : activeRoute === 'mentorship-checkins'
          ? 'Log check-in'
          : 'New pairing';

  const renderNavButton = ({
    id,
    label,
    Icon,
    count,
  }: {
    id: AppRoute;
    label: string;
    Icon: typeof LayoutDashboard;
    count?: number;
  }) => {
    const active = activeRoute === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => handleNavClick(id)}
        className={`flex w-full min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          active
            ? 'bg-[#FDF0F5] text-[#9E2556]'
            : 'text-[#665B60] hover:bg-[#F7EFF3] hover:text-[#171315]'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${active ? 'text-[#B83268]' : 'text-[#968B90]'}`}
            aria-hidden="true"
          />
          <span>{label}</span>
        </span>
        {count !== undefined && (
          <span className="font-mono text-xs font-medium text-[#B83268] tabular-nums">
            {count}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        {/* Minimal Brand Header */}
        <div className="flex items-center gap-3 px-5 py-5">
          <WimLogo size={30} className="shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold tracking-tight text-[#171315] truncate">
              WIM Tracker
            </p>
            <p className="text-[11px] text-[#85787E] truncate">Women in Mining · Wits</p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Primary navigation" className="px-3 pt-2 space-y-0.5">
          {permissions.canAccessSponsorshipPages && primaryNavItems.map(renderNavButton)}

          {/* Mentorship Section */}
          <div className={permissions.canAccessSponsorshipPages ? 'pt-4 pb-1 px-3' : 'pt-1 pb-1 px-3'}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#968B90]">
              Mentorship
            </p>
          </div>
          {mentorshipNavItems.map(renderNavButton)}

          {(permissions.canManagePrivacyRequests || permissions.canManageRetention) && (
            <>
              <div className="pt-4 pb-1 px-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#968B90]">
                  Privacy &amp; POPIA
                </p>
              </div>
              {permissions.canManagePrivacyRequests &&
                renderNavButton({
                  id: 'privacy-requests',
                  label: 'Privacy requests',
                  Icon: ShieldCheck,
                  count: openPrivacyRequestCount > 0 ? openPrivacyRequestCount : undefined,
                })}
              {permissions.canManageRetention &&
                renderNavButton({
                  id: 'retention-review',
                  label: 'Retention review',
                  Icon: Archive,
                  count: retentionCandidateCount > 0 ? retentionCandidateCount : undefined,
                })}
            </>
          )}

          {/* Support & Governance */}
          <div className="pt-4 pb-1 px-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#968B90]">
              Support
            </p>
          </div>
          {permissions.canViewHelpPage &&
            renderNavButton({
              id: 'help',
              label: 'Help & Handover',
              Icon: HelpCircle,
            })}
          {permissions.canManageFeedbackInbox &&
            renderNavButton({
              id: 'feedback',
              label: 'Feedback inbox',
              Icon: MessageSquarePlus,
              count: openFeedbackCount > 0 ? openFeedbackCount : undefined,
            })}

          {permissions.canAccessSponsorshipPages && (
            <div className="pt-3 mt-2 border-t border-[#F3E6EC]">
              {renderNavButton({ id: 'settings', label: 'Settings', Icon: Settings })}
            </div>
          )}
        </nav>
      </div>

      {/* Signed-in User Footer */}
      <div className="border-t border-[#EFE2E8] px-4 py-4 space-y-1.5">
        <button
          type="button"
          onClick={() => handleNavClick('notification-settings')}
          className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeRoute === 'notification-settings'
              ? 'bg-[#FDF0F5] text-[#9E2556]'
              : 'text-[#665B60] hover:bg-[#F7EFF3] hover:text-[#171315]'
          }`}
        >
          <Bell
            className={`h-3.5 w-3.5 shrink-0 ${
              activeRoute === 'notification-settings' ? 'text-[#B83268]' : 'text-[#968B90]'
            }`}
            aria-hidden="true"
          />
          <span>Notifications</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('my-privacy')}
          className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeRoute === 'my-privacy'
              ? 'bg-[#FDF0F5] text-[#9E2556]'
              : 'text-[#665B60] hover:bg-[#F7EFF3] hover:text-[#171315]'
          }`}
        >
          <ShieldCheck
            className={`h-3.5 w-3.5 shrink-0 ${
              activeRoute === 'my-privacy' ? 'text-[#B83268]' : 'text-[#968B90]'
            }`}
            aria-hidden="true"
          />
          <span>Privacy &amp; my data</span>
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDF0F5] text-xs font-semibold text-[#9E2556]">
            {getInitials(user.displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#171315]">{user.displayName}</p>
            <p className="truncate text-[11px] text-[#85787E]">
              {isPreviewing ? accessLabel : `${user.role} · ${accessLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-lg p-1.5 text-[#968B90] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer shrink-0"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#FAF5F7] text-[#171315] flex">
      {/* Subtle Ambient Rose Glow */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(55% 45% at 88% 0%, rgba(235, 195, 212, 0.28) 0%, rgba(250, 245, 247, 0) 70%), radial-gradient(45% 40% at 15% 95%, rgba(242, 205, 221, 0.22) 0%, rgba(250, 245, 247, 0) 70%)',
        }}
      />

      {/* Desktop Frosted Sidebar */}
      <aside className="no-print-when-report relative z-10 hidden lg:block w-60 shrink-0 border-r border-[#EFE2E8] bg-white/80 backdrop-blur-xl">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Slide-out Sidebar */}
      {mobileMenuOpen && (
        <div
          className="no-print-when-report fixed inset-0 z-50 flex lg:hidden bg-[#171315]/25 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <aside className="relative h-full w-68 max-w-[85vw] border-r border-[#EFE2E8] bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-2 text-[#665B60] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Viewport */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Clean Airy Top Bar */}
        <header className="no-print-when-report sticky top-0 z-30 border-b border-[#EFE2E8]/80 bg-[#FAF5F7]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#EAD9E0] bg-white text-[#171315] hover:bg-[#FAF6F8] lg:hidden cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#171315] truncate">
                {activeRoute === 'diary' && !permissions.canManageDiary
                  ? 'Committee updates'
                  : ROUTE_TITLES[activeRoute]}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isRealChairperson && (
                <div
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isPreviewing
                      ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                      : 'border-[#EAD9E0] bg-white text-[#665B60] hover:border-[#D9B8C6]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <label htmlFor="preview-role-select" className="sr-only">
                    Preview view
                  </label>
                  <select
                    id="preview-role-select"
                    value={previewRole}
                    onChange={(e) => onChangePreviewRole(e.target.value as PreviewRoleOption)}
                    className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="none">Preview view</option>
                    <option value="Treasurer">Preview: Treasurer</option>
                    <option value="Sponsorship Officer">Preview: Sponsorship Officer</option>
                    <option value="Mentorship Lead">Preview: Mentorship Lead</option>
                    <option value="Committee">Preview: Committee (View-only)</option>
                    <option value="Mentor">Preview: Mentor Portal</option>
                    <option value="Mentee">Preview: Mentee Portal</option>
                  </select>
                </div>
              )}

              <NotificationBell
                notifications={notifications}
                readIds={notificationReadIds}
                onMarkAsRead={(id) => onMarkNotificationRead?.(id)}
                onMarkAllAsRead={(ids) => onMarkAllNotificationsRead?.(ids)}
                onNavigateTarget={(notif) => onNavigateNotificationTarget?.(notif)}
                onPreviewEmail={(notif) => onPreviewNotificationEmail?.(notif)}
                onOpenSettings={() => handleNavClick('notification-settings')}
              />

              {isPrivacyGovernanceRoute ? null : isMentorshipRoute ? (
                permissions.canManageMentorship &&
                onMentorshipPrimaryAction &&
                activeRoute !== 'mentorship-applications' ? (
                  <button
                    type="button"
                    onClick={onMentorshipPrimaryAction}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{mentorshipActionLabel}</span>
                  </button>
                ) : !permissions.canManageMentorship ? (
                  <span className="inline-flex min-h-[36px] items-center rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#665B60]">
                    View-only
                  </span>
                ) : null
              ) : permissions.canCreateSponsor ? (
                <button
                  type="button"
                  onClick={onAddSponsor}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add sponsor</span>
                </button>
              ) : (
                <span className="inline-flex min-h-[36px] items-center rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#665B60]">
                  View-only
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8">
          {children}
        </main>

        <div className="no-print-when-report">
          <PrivacyFooter
            onOpenPrivacy={onOpenPrivacyNotice}
            noticeVersion={privacyNoticeVersion}
          />
        </div>
      </div>
    </div>
  );
}
