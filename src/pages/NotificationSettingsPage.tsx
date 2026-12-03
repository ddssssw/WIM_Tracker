import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import {
  NOTIFICATION_TYPE_META,
  getAllowedNotificationTypesForUser,
  notificationService,
} from '../services/notificationService';
import { privacyRepository } from '../services/privacyRepository';
import { AuthUser } from '../types/auth';
import {
  DIGEST_FREQUENCIES,
  DigestFrequency,
  NotificationType,
  UserNotificationPreferences,
} from '../types/notification';
import { UserConsentRecord } from '../types/privacy';

interface NotificationSettingsPageProps {
  currentUser: AuthUser;
  userConsent: UserConsentRecord | null;
  onOpenPrivacySettings?: () => void;
  onSavedNotice?: (msg: string) => void;
}

export function NotificationSettingsPage({
  currentUser,
  userConsent,
  onOpenPrivacySettings,
  onSavedNotice,
}: NotificationSettingsPageProps) {
  const allowedTypes = getAllowedNotificationTypesForUser(currentUser);
  const [prefs, setPrefs] = useState<UserNotificationPreferences>(() =>
    notificationService.getPreferences(currentUser.uid)
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPrefs(notificationService.getPreferences(currentUser.uid));
  }, [currentUser.uid]);

  const handleToggleChannel = (
    type: NotificationType,
    channel: 'inApp' | 'email',
    nextVal: boolean
  ) => {
    setSaved(false);
    setPrefs((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [type]: {
          ...prev.channels[type],
          [channel]: nextVal,
        },
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await notificationService.savePreferences(currentUser, {
      digestFrequency: prefs.digestFrequency,
      channels: prefs.channels,
    });
    setPrefs(updated);
    setSaved(true);
    onSavedNotice?.('Notification preferences saved.');
  };

  const handleToggleProgrammeEmailConsent = async () => {
    if (!userConsent) return;
    await privacyRepository.updateOptionalConsents(currentUser, {
      programmeEmailsConsent: !userConsent.programmeEmailsConsent,
      anonymisedReportsConsent: userConsent.anonymisedReportsConsent,
    });
    onSavedNotice?.(
      !userConsent.programmeEmailsConsent
        ? 'Opted in to optional programme & reminder emails under POPIA.'
        : 'Opted out of optional programme & reminder emails.'
    );
  };

  const emailConsentOn = Boolean(userConsent?.programmeEmailsConsent);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-[#171315]">
            Notification preferences
          </h1>
          <p className="mt-1 text-xs text-[#665B60]">
            Choose which alerts appear in your bell feed and email digests for your{' '}
            <strong className="text-[#171315]">{currentUser.role}</strong> account.
          </p>
        </div>
      </div>

      {/* POPIA Consent Status Banner */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-5 backdrop-blur-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#171315]">
                POPIA optional programme &amp; reminder emails consent:{' '}
                <span className={emailConsentOn ? 'text-[#176840]' : 'text-[#9E2556]'}>
                  {emailConsentOn ? 'Enabled' : 'Paused (opted out)'}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#665B60]">
                Optional reminder and programme emails only dispatch when your POPIA email consent is enabled.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userConsent && (
              <button
                type="button"
                onClick={() => void handleToggleProgrammeEmailConsent()}
                className="rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
              >
                {emailConsentOn ? 'Pause programme emails' : 'Enable programme emails'}
              </button>
            )}
            {onOpenPrivacySettings && (
              <button
                type="button"
                onClick={onOpenPrivacySettings}
                className="text-xs font-semibold text-[#9E2556] hover:underline cursor-pointer"
              >
                Privacy &amp; my data
              </button>
            )}
          </div>
        </div>
      </section>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Notification settings saved.</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl space-y-6"
      >
        {/* Digest Frequency */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171315]">
            Email digest frequency
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DIGEST_FREQUENCIES.map((freq: DigestFrequency) => {
              const selected = prefs.digestFrequency === freq;
              return (
                <button
                  key={freq}
                  type="button"
                  onClick={() => {
                    setSaved(false);
                    setPrefs((prev) => ({ ...prev, digestFrequency: freq }));
                  }}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556] font-semibold'
                      : 'border-[#EAD9E0] bg-white text-[#473E42] hover:border-[#D9B8C6]'
                  }`}
                >
                  <div>{freq}</div>
                  <div className="mt-0.5 text-[10px] font-normal text-[#73666B]">
                    {freq === 'Immediate'
                      ? 'Send as events happen'
                      : freq === 'Daily'
                        ? 'Single daily summary'
                        : 'Monday weekly digest'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Per-Type Channel Toggles */}
        <div className="space-y-3 border-t border-[#F3E6EC] pt-5">
          <p className="text-xs font-semibold text-[#171315]">
            Notification channels ({allowedTypes.length} available for {currentUser.role})
          </p>
          <div className="divide-y divide-[#F3E6EC] rounded-2xl border border-[#EFE2E8]">
            {allowedTypes.map((type) => {
              const meta = NOTIFICATION_TYPE_META[type];
              const setting = prefs.channels[type] ?? { inApp: true, email: true };
              return (
                <div
                  key={type}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#171315]">{meta.label}</p>
                    <p className="mt-0.5 text-[11px] text-[#73666B]">{meta.description}</p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={setting.inApp}
                        onChange={(e) => handleToggleChannel(type, 'inApp', e.target.checked)}
                        className="accent-[#B83268]"
                      />
                      <Bell className="h-3.5 w-3.5 text-[#73666B]" aria-hidden="true" />
                      <span>In-app</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={setting.email}
                        onChange={(e) => handleToggleChannel(type, 'email', e.target.checked)}
                        className="accent-[#B83268]"
                      />
                      <Mail className="h-3.5 w-3.5 text-[#73666B]" aria-hidden="true" />
                      <span>Email</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#F3E6EC] pt-4">
          <button
            type="submit"
            className="min-h-[40px] rounded-xl bg-[#B83268] px-5 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] cursor-pointer"
          >
            Save preferences
          </button>
        </div>
      </form>
    </div>
  );
}
