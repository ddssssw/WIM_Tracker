import { useEffect, useRef, useState } from 'react';
import { Bell, Check, Mail, Settings } from 'lucide-react';
import { AppNotification } from '../../types/notification';
import { formatDisplayDate } from '../../utils/formatters';

interface NotificationBellProps {
  notifications: AppNotification[];
  readIds: Set<string>;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: (ids: string[]) => void;
  onNavigateTarget: (notification: AppNotification) => void;
  onPreviewEmail: (notification: AppNotification) => void;
  onOpenSettings: () => void;
}

export function NotificationBell({
  notifications,
  readIds,
  onMarkAsRead,
  onMarkAllAsRead,
  onNavigateTarget,
  onPreviewEmail,
  onOpenSettings,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
        aria-label={`Notifications (${unreadCount} unread)`}
        title="Notifications"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B83268] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          className="absolute right-0 mt-2 w-[340px] max-w-[90vw] rounded-2xl border border-[#EFE2E8] bg-white/98 backdrop-blur-xl shadow-[0_24px_60px_-16px_rgba(23,19,21,0.2)] z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#F3E6EC] px-4 py-3">
            <div>
              <p className="font-display text-xs font-semibold text-[#171315]">Notifications</p>
              <p className="text-[11px] text-[#73666B] tabular-nums">
                {unreadCount} unread · {notifications.length} total
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => onMarkAllAsRead(notifications.map((n) => n.id))}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#9E2556] hover:bg-[#FDF0F5] cursor-pointer"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2 py-1 text-[11px] font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                title="Notification settings"
              >
                <Settings className="h-3 w-3" aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#F5EAF0]">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#73666B]">
                No notifications right now.
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !readIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`px-4 py-3 text-xs transition-colors ${
                      isUnread ? 'bg-[#FDF8FA]' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[#171315]">{item.title}</p>
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => onMarkAsRead(item.id)}
                          className="shrink-0 text-[10px] font-semibold text-[#9E2556] hover:underline cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#473E42]">{item.message}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#85787E]">
                        {formatDisplayDate(item.createdAt.slice(0, 10))}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onMarkAsRead(item.id);
                            onPreviewEmail(item);
                            setOpen(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#EAD9E0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                        >
                          <Mail className="h-3 w-3" aria-hidden="true" />
                          <span>Preview email</span>
                        </button>
                        {item.targetRoute && (
                          <button
                            type="button"
                            onClick={() => {
                              onMarkAsRead(item.id);
                              onNavigateTarget(item);
                              setOpen(false);
                            }}
                            className="rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
                          >
                            {item.actionLabel || 'Open'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
