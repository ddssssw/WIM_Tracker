import React from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  Eye,
  HeartHandshake,
  LogOut,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { AppNotification } from '../../types/notification';
import { navigateToPath } from '../../utils/navigation';
import { NotificationBell } from '../notifications/NotificationBell';
import { PrivacyFooter } from '../privacy/PrivacyFooter';
import { WimLogo } from '../WimLogo';

export type PortalRoute =
  | 'portal-pairing'
  | 'portal-checkin'
  | 'portal-history'
  | 'portal-profile'
  | 'portal-guide'
  | 'portal-mydata'
  | 'portal-notifications';

interface MentorshipPortalShellProps {
  activeRoute: PortalRoute;
  onNavigate: (route: PortalRoute) => void;
  user: AuthUser;
  onSignOut: () => void;
  onExitPreview?: () => void;
  onOpenPrivacyNotice?: () => void;
  privacyNoticeVersion?: string;
  notifications?: AppNotification[];
  notificationReadIds?: Set<string>;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: (ids: string[]) => void;
  onNavigateNotificationTarget?: (notification: AppNotification) => void;
  onPreviewNotificationEmail?: (notification: AppNotification) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: PortalRoute;
  label: string;
  Icon: typeof HeartHandshake;
}> = [
  { id: 'portal-pairing', label: 'My Pairing', Icon: HeartHandshake },
  { id: 'portal-checkin', label: 'Check in', Icon: ClipboardCheck },
  { id: 'portal-history', label: 'History', Icon: Clock },
  { id: 'portal-profile', label: 'Profile', Icon: UserCircle2 },
  { id: 'portal-guide', label: 'Guide', Icon: BookOpen },
  { id: 'portal-mydata', label: 'My data', Icon: ShieldCheck },
];

export function MentorshipPortalShell({
  activeRoute,
  onNavigate,
  user,
  onSignOut,
  onExitPreview,
  onOpenPrivacyNotice,
  privacyNoticeVersion,
  notifications = [],
  notificationReadIds = new Set<string>(),
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateNotificationTarget,
  onPreviewNotificationEmail,
  children,
}: MentorshipPortalShellProps) {
  return (
    <div className="relative min-h-screen bg-[#FAF5F7] text-[#171315] flex flex-col pb-20 sm:pb-0">
      {/* Subtle Ambient Blush Lighting */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(60% 45% at 85% 0%, rgba(235, 195, 212, 0.3) 0%, rgba(250, 245, 247, 0) 70%), radial-gradient(45% 40% at 10% 95%, rgba(242, 205, 221, 0.22) 0%, rgba(250, 245, 247, 0) 70%)',
        }}
      />

      {/* Optional Chairperson Preview Banner (never shown to real Mentor/Mentee users) */}
      {onExitPreview && (
        <div className="relative z-40 border-b border-[#E5B8CB] bg-[#FDF0F5] px-4 py-2.5 text-xs text-[#6E1A3D]">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Eye className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>
                Previewing <strong>{user.role}</strong> check-in portal ({user.displayName})
              </span>
            </span>
            <button
              type="button"
              onClick={onExitPreview}
              className="font-semibold text-[#9E2556] hover:underline cursor-pointer"
            >
              Return to Chairperson view
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#EFE2E8] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <WimLogo size={28} className="shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold tracking-tight text-[#171315] truncate">
                WIM Mentorship
              </p>
              <p className="text-[11px] text-[#73666B] truncate">
                {user.role} · {user.displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell
              notifications={notifications}
              readIds={notificationReadIds}
              onMarkAsRead={(id) => onMarkNotificationRead?.(id)}
              onMarkAllAsRead={(ids) => onMarkAllNotificationsRead?.(ids)}
              onNavigateTarget={(notif) => onNavigateNotificationTarget?.(notif)}
              onPreviewEmail={(notif) => onPreviewNotificationEmail?.(notif)}
              onOpenSettings={() => onNavigate('portal-notifications')}
            />
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] hover:bg-[#FAF6F8] transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 text-[#85787E]" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Desktop / Tablet Clean Tab Strip */}
        <nav
          aria-label="Mentorship portal navigation"
          className="hidden sm:block border-t border-[#F3E6EC] bg-[#FAF6F8]/70"
        >
          <div className="mx-auto flex max-w-3xl items-center gap-1.5 px-6 py-2">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FDF0F5] text-[#9E2556] border border-[#E5B8CB]'
                      : 'text-[#665B60] hover:bg-white hover:text-[#171315] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${active ? 'text-[#B83268]' : 'text-[#968B90]'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <PrivacyFooter
        onOpenPrivacy={
          onOpenPrivacyNotice ?? (() => navigateToPath('/privacy'))
        }
        noticeVersion={privacyNoticeVersion}
        compact
        className="relative z-10"
      />

      {/* Mobile-First Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile mentorship portal navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#EFE2E8] bg-white/95 backdrop-blur-xl px-1.5 py-1.5 shadow-[0_-8px_24px_-12px_rgba(23,19,21,0.12)]"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeRoute === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#FDF0F5] text-[#9E2556]' : 'text-[#665B60]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#B83268]' : 'text-[#968B90]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
