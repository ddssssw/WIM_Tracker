import { ArrowRight, CheckCircle2, Circle, ListChecks, X } from 'lucide-react';
import { helpService } from '../../services/helpService';
import { AuthUser, CommitteeRole, isParticipantRole } from '../../types/auth';

interface OnboardingChecklistModalProps {
  open: boolean;
  user: AuthUser;
  onNavigateRoute: (route: string) => void;
  onClose: () => void;
}

export function OnboardingChecklistModal({
  open,
  user,
  onNavigateRoute,
  onClose,
}: OnboardingChecklistModalProps) {
  if (!open || isParticipantRole(user.role)) return null;

  const role = user.role as CommitteeRole;
  const items = helpService.getChecklistForRole(role);
  const progress = helpService.getOnboardingProgress(user);
  const completedSet = new Set(progress?.completedIds ?? []);
  const completedCount = items.filter((i) => completedSet.has(i.id)).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 100;

  const handleSkipForNow = () => {
    helpService.skipOrDismissOnboarding(user, true);
    onClose();
  };

  const handleDone = () => {
    helpService.skipOrDismissOnboarding(user, false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171315]/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-checklist-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-white bg-white/96 backdrop-blur-2xl shadow-[0_32px_80px_-20px_rgba(23,19,21,0.22)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#F3E6EC] px-6 py-4.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF0F5] text-[#B83268]">
              <ListChecks className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="onboarding-checklist-title"
                  className="font-display text-base font-semibold text-[#171315]"
                >
                  Welcome to WIM — Getting Started
                </h2>
                <span className="rounded-md bg-[#FDF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#9E2556]">
                  {role}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#73666B]">
                First-sign-in checklist tailored to your committee portfolio. Reopen anytime from Help.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSkipForNow}
            className="rounded-lg p-1.5 text-[#73666B] hover:bg-[#FAF0F4] hover:text-[#171315] cursor-pointer"
            aria-label="Close onboarding checklist"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Progress */}
          <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#473E42]">Setup progress</span>
              <span className="font-mono font-semibold text-[#9E2556] tabular-nums">
                {completedCount} / {items.length} ({pct}%)
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#EAD9E0]">
              <div
                className="h-full rounded-full bg-[#B83268] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Checklist Items */}
          <div className="space-y-2.5">
            {items.map((item) => {
              const checked = completedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-[#EFE2E8] bg-white hover:border-[#D9B8C6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => helpService.toggleChecklistItem(user, item.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                  >
                    {checked ? (
                      <CheckCircle2
                        className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#B83268]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={`text-xs font-semibold ${
                          checked ? 'line-through text-[#665B60]' : 'text-[#171315]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] leading-relaxed text-[#665B60]">
                        {item.description}
                      </p>
                    </div>
                  </button>

                  {item.route && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateRoute(item.route!);
                        handleDone();
                      }}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#9E2556] hover:border-[#B83268] shrink-0 cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E6EC] px-6 py-4">
          <button
            type="button"
            onClick={handleSkipForNow}
            className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-1.5 text-xs font-medium text-[#665B60] hover:text-[#171315] cursor-pointer"
          >
            Skip for now
          </button>

          <button
            type="button"
            onClick={handleDone}
            className="min-h-[38px] rounded-xl bg-[#B83268] px-5 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
