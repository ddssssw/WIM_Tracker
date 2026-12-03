import React, { useEffect, useState } from 'react';
import { Archive, Bell, BookOpen, CheckCircle2, Download, HeartHandshake, Mail, RotateCcw, Shield, ShieldCheck, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MyDataPrivacyView } from '../components/privacy/MyDataPrivacyView';
import { useAuth } from '../context/AuthContext';
import { FIRESTORE_COLLECTIONS } from '../firebase/collections';
import { firebaseConfig, isFirebaseConfigured } from '../firebase/config';
import { helpService } from '../services/helpService';
import { notificationService } from '../services/notificationService';
import { privacyRepository } from '../services/privacyRepository';
import { AuthUser, COMMITTEE_ROLES, CommitteeRole, getRoleAccessLabel } from '../types/auth';
import { HelpSection } from '../types/helpFeedback';
import { MentorshipSettings } from '../types/mentorship';
import { EmailDispatchPreview, EmailTemplateConfig, NotificationType } from '../types/notification';
import {
  DataSubjectRequest,
  PrivacyNoticeConfig,
  RetentionSettings,
  UserConsentRecord,
} from '../types/privacy';
import { formatDisplayDate } from '../utils/formatters';
import { formatDateTimeDisplay } from '../utils/mentorship';
import { RolePermissions } from '../utils/permissions';
import { downloadHandoverPackPdf } from '../utils/reportExport';

interface SettingsPageProps {
  currentUser: AuthUser;
  sponsorCount: number;
  permissions: RolePermissions;
  mentorshipSettings: MentorshipSettings;
  privacyNotice: PrivacyNoticeConfig;
  retentionSettings: RetentionSettings;
  userConsent: UserConsentRecord | null;
  ownPrivacyRequests: DataSubjectRequest[];
  onSaveMentorshipSettings: (updates: Partial<MentorshipSettings>) => Promise<void>;
  onResetMentorshipSampleData: () => Promise<void>;
  onExportCsv: () => void;
  onResetSampleData: () => Promise<void>;
  onClearAllSponsors: () => Promise<void>;
  onOpenPrivacyNotice: () => void;
  onOpenRetentionReview?: () => void;
  onOpenNotificationSettings?: () => void;
  onPreviewEmailTemplate?: (preview: EmailDispatchPreview) => void;
}

export function SettingsPage({
  currentUser,
  sponsorCount,
  permissions,
  mentorshipSettings,
  privacyNotice,
  retentionSettings,
  userConsent,
  ownPrivacyRequests,
  onSaveMentorshipSettings,
  onResetMentorshipSampleData,
  onExportCsv,
  onResetSampleData,
  onClearAllSponsors,
  onOpenPrivacyNotice,
  onOpenRetentionReview,
  onOpenNotificationSettings,
  onPreviewEmailTemplate,
}: SettingsPageProps) {
  const {
    user,
    committeeMembers,
    updateProfile,
    updateMemberRole,
    getAdminPasscode,
    setAdminPasscode,
    signOut,
  } = useAuth();
  const firebaseConfigured = isFirebaseConfigured();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [passcodeInput, setPasscodeInput] = useState(() =>
    permissions.canManageRoles ? getAdminPasscode() : ''
  );
  const [passcodeSaved, setPasscodeSaved] = useState(false);
  const [roleMessage, setRoleMessage] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const [maxMenteesInput, setMaxMenteesInput] = useState(
    String(mentorshipSettings.maxMenteesPerMentor)
  );
  const [overdueDaysInput, setOverdueDaysInput] = useState(
    String(mentorshipSettings.overdueDaysThreshold)
  );
  const [minStudentYearInput, setMinStudentYearInput] = useState(
    String(mentorshipSettings.eligibility.minStudentMentorYear)
  );
  const [minIndustryExpInput, setMinIndustryExpInput] = useState(
    String(mentorshipSettings.eligibility.minIndustryMentorYearsExperience)
  );
  const [minCheckInsTermInput, setMinCheckInsTermInput] = useState(
    String(mentorshipSettings.eligibility.minCheckInsPerTerm)
  );
  const [mentorshipSaved, setMentorshipSaved] = useState(false);
  const [mentorshipError, setMentorshipError] = useState('');

  const [activeTab, setActiveTab] = useState<'general' | 'privacy'>('general');

  const [cocVersionInput, setCocVersionInput] = useState(
    mentorshipSettings.codeOfConduct.version
  );
  const [cocTextInput, setCocTextInput] = useState(mentorshipSettings.codeOfConduct.text);
  const [cocSaved, setCocSaved] = useState(false);
  const [cocError, setCocError] = useState('');

  // POPIA Privacy Notice editor state (Chairperson only)
  const [noticeVersionInput, setNoticeVersionInput] = useState(privacyNotice.version);
  const [noticeContactNameInput, setNoticeContactNameInput] = useState(privacyNotice.contactName);
  const [noticeContactEmailInput, setNoticeContactEmailInput] = useState(
    privacyNotice.contactEmail
  );
  const [noticeContactDetailsInput, setNoticeContactDetailsInput] = useState(
    privacyNotice.contactDetails
  );
  const [noticeTextInput, setNoticeTextInput] = useState(privacyNotice.text);
  const [noticeSaved, setNoticeSaved] = useState(false);
  const [noticeError, setNoticeError] = useState('');

  // Retention periods editor state (Chairperson only)
  const [retAppsMonths, setRetAppsMonths] = useState(
    String(retentionSettings.unsuccessfulApplicationsMonths)
  );
  const [retPairingsMonths, setRetPairingsMonths] = useState(
    String(retentionSettings.endedPairingsMonths)
  );
  const [retSponsorsMonths, setRetSponsorsMonths] = useState(
    String(retentionSettings.inactiveSponsorsMonths)
  );
  const [retentionSaved, setRetentionSaved] = useState(false);
  const [retentionError, setRetentionError] = useState('');
  const [archiveSaved, setArchiveSaved] = useState('');

  // Email Templates Editor (Chairperson only)
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplateConfig[]>(() =>
    notificationService.getEmailTemplates()
  );
  const [selectedTemplateType, setSelectedTemplateType] =
    useState<NotificationType>('renewals_due');
  const [tplSubjectInput, setTplSubjectInput] = useState('');
  const [tplBodyInput, setTplBodyInput] = useState('');
  const [tplSaved, setTplSaved] = useState(false);
  const [tplError, setTplError] = useState('');

  // Committee Help & Handover Pack Editor (Chairperson only, per cycle)
  const [helpCycle, setHelpCycle] = useState(mentorshipSettings.activeCycle);
  const [helpSections, setHelpSections] = useState<HelpSection[]>(
    () => helpService.getHelpForCycle(mentorshipSettings.activeCycle).sections
  );
  const [helpHandoverNotes, setHelpHandoverNotes] = useState<string>(
    () => helpService.getHelpForCycle(mentorshipSettings.activeCycle).handoverNotes
  );
  const [helpSaved, setHelpSaved] = useState(false);
  const [helpError, setHelpError] = useState('');

  useEffect(() => {
    setMaxMenteesInput(String(mentorshipSettings.maxMenteesPerMentor));
    setOverdueDaysInput(String(mentorshipSettings.overdueDaysThreshold));
    setMinStudentYearInput(String(mentorshipSettings.eligibility.minStudentMentorYear));
    setMinIndustryExpInput(
      String(mentorshipSettings.eligibility.minIndustryMentorYearsExperience)
    );
    setMinCheckInsTermInput(String(mentorshipSettings.eligibility.minCheckInsPerTerm));
  }, [mentorshipSettings]);

  useEffect(() => {
    setCocVersionInput(mentorshipSettings.codeOfConduct.version);
    setCocTextInput(mentorshipSettings.codeOfConduct.text);
  }, [mentorshipSettings.codeOfConduct.version, mentorshipSettings.codeOfConduct.text]);

  useEffect(() => {
    setNoticeVersionInput(privacyNotice.version);
    setNoticeContactNameInput(privacyNotice.contactName);
    setNoticeContactEmailInput(privacyNotice.contactEmail);
    setNoticeContactDetailsInput(privacyNotice.contactDetails);
    setNoticeTextInput(privacyNotice.text);
  }, [privacyNotice]);

  useEffect(() => {
    setRetAppsMonths(String(retentionSettings.unsuccessfulApplicationsMonths));
    setRetPairingsMonths(String(retentionSettings.endedPairingsMonths));
    setRetSponsorsMonths(String(retentionSettings.inactiveSponsorsMonths));
  }, [retentionSettings]);

  useEffect(() => {
    const activeTpl = emailTemplates.find((t) => t.type === selectedTemplateType);
    if (activeTpl) {
      setTplSubjectInput(activeTpl.subject);
      setTplBodyInput(activeTpl.body);
      setTplSaved(false);
      setTplError('');
    }
  }, [selectedTemplateType, emailTemplates]);

  useEffect(() => {
    const content = helpService.getHelpForCycle(helpCycle);
    setHelpSections(content.sections);
    setHelpHandoverNotes(content.handoverNotes);
    setHelpSaved(false);
    setHelpError('');
  }, [helpCycle]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaved(false);
    if (!displayName.trim()) {
      setProfileError('Display name cannot be empty.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile({ displayName });
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRoleChange = async (uid: string, nextRole: CommitteeRole) => {
    setRoleMessage('');
    try {
      await updateMemberRole(uid, nextRole);
      setRoleMessage('Member role updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update member role.');
    }
  };

  const handleSavePasscode = (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeSaved(false);
    setProfileError('');
    try {
      setAdminPasscode(passcodeInput);
      setPasscodeSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save passcode.');
    }
  };

  const handleSaveMentorshipProgramme = async (e: React.FormEvent) => {
    e.preventDefault();
    setMentorshipError('');
    setMentorshipSaved(false);
    const maxMentees = Math.round(Number(maxMenteesInput));
    const overdueDays = Math.round(Number(overdueDaysInput));
    const minStudentYear = Math.round(Number(minStudentYearInput));
    const minIndustryExp = Number(minIndustryExpInput);
    const minCheckInsTerm = Math.round(Number(minCheckInsTermInput));

    if (!Number.isFinite(maxMentees) || maxMentees < 1 || maxMentees > 12) {
      setMentorshipError('Max mentees per mentor must be between 1 and 12.');
      return;
    }
    if (!Number.isFinite(overdueDays) || overdueDays < 7 || overdueDays > 180) {
      setMentorshipError('Check-in overdue threshold must be between 7 and 180 days.');
      return;
    }
    if (!Number.isFinite(minStudentYear) || minStudentYear < 1 || minStudentYear > 7) {
      setMentorshipError('Minimum student mentor year must be between 1 and 7.');
      return;
    }
    if (!Number.isFinite(minIndustryExp) || minIndustryExp < 0 || minIndustryExp > 40) {
      setMentorshipError('Minimum industry years of experience must be between 0 and 40.');
      return;
    }
    if (!Number.isFinite(minCheckInsTerm) || minCheckInsTerm < 1 || minCheckInsTerm > 20) {
      setMentorshipError('Minimum check-ins per term must be between 1 and 20.');
      return;
    }

    try {
      const updates: Partial<MentorshipSettings> = {
        maxMenteesPerMentor: maxMentees,
        overdueDaysThreshold: overdueDays,
      };
      if (permissions.isAdmin) {
        updates.eligibility = {
          minStudentMentorYear: minStudentYear,
          minIndustryMentorYearsExperience: minIndustryExp,
          minCheckInsPerTerm: minCheckInsTerm,
        };
      }
      await onSaveMentorshipSettings(updates);
      setMentorshipSaved(true);
    } catch (err) {
      setMentorshipError(
        err instanceof Error ? err.message : 'Could not save mentorship settings.'
      );
    }
  };

  const handleSaveCodeOfConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCocError('');
    setCocSaved(false);
    if (!cocVersionInput.trim() || !cocTextInput.trim()) {
      setCocError('Version label and Code of Conduct text are required.');
      return;
    }
    try {
      await onSaveMentorshipSettings({
        codeOfConduct: {
          version: cocVersionInput.trim(),
          text: cocTextInput.trim(),
          updatedAt: new Date().toISOString(),
          updatedBy: user?.displayName ?? 'Committee Admin',
        },
      });
      setCocSaved(true);
    } catch (err) {
      setCocError(err instanceof Error ? err.message : 'Could not save Code of Conduct.');
    }
  };

  const handleSavePrivacyNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeError('');
    setNoticeSaved(false);
    try {
      await privacyRepository.updatePrivacyNotice(currentUser, {
        version: noticeVersionInput,
        contactName: noticeContactNameInput,
        contactEmail: noticeContactEmailInput,
        contactDetails: noticeContactDetailsInput,
        text: noticeTextInput,
      });
      setNoticeSaved(true);
    } catch (err) {
      setNoticeError(err instanceof Error ? err.message : 'Unable to save Privacy Notice.');
    }
  };

  const handleSaveRetention = async (e: React.FormEvent) => {
    e.preventDefault();
    setRetentionError('');
    setRetentionSaved(false);
    const appsM = Math.round(Number(retAppsMonths));
    const pairM = Math.round(Number(retPairingsMonths));
    const spM = Math.round(Number(retSponsorsMonths));
    if (
      !Number.isFinite(appsM) ||
      appsM < 1 ||
      !Number.isFinite(pairM) ||
      pairM < 1 ||
      !Number.isFinite(spM) ||
      spM < 1
    ) {
      setRetentionError('Retention periods must all be at least 1 month.');
      return;
    }
    try {
      await privacyRepository.updateRetentionSettings(currentUser, {
        unsuccessfulApplicationsMonths: appsM,
        endedPairingsMonths: pairM,
        inactiveSponsorsMonths: spM,
      });
      setRetentionSaved(true);
    } catch (err) {
      setRetentionError(err instanceof Error ? err.message : 'Unable to update retention rules.');
    }
  };

  const handleToggleCycleArchive = async (cycle: string) => {
    setArchiveSaved('');
    const current = mentorshipSettings.archivedCycles ?? [];
    const next = current.includes(cycle)
      ? current.filter((c) => c !== cycle)
      : [...current, cycle];
    await onSaveMentorshipSettings({ archivedCycles: next });
    setArchiveSaved(
      next.includes(cycle)
        ? `Cycle ${cycle} archived (read-only & queued for retention review).`
        : `Cycle ${cycle} restored to active editing.`
    );
  };

  const handleSaveEmailTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setTplError('');
    setTplSaved(false);
    try {
      const updated = await notificationService.updateEmailTemplate(
        currentUser,
        selectedTemplateType,
        { subject: tplSubjectInput, body: tplBodyInput }
      );
      setEmailTemplates(updated);
      setTplSaved(true);
    } catch (err) {
      setTplError(err instanceof Error ? err.message : 'Unable to save template.');
    }
  };

  const handlePreviewSelectedTemplate = () => {
    if (!onPreviewEmailTemplate) return;
    const preview = notificationService.buildEmailPreview(
      {
        id: `tpl_preview_${selectedTemplateType}`,
        type: selectedTemplateType,
        title: 'Sample WIM Alert Summary',
        message:
          'This is a preview of the notification message body with sample details for your committee or mentorship recipient.',
        createdAt: new Date().toISOString(),
        recipientEmail: currentUser.email,
        recipientName: currentUser.displayName,
        senderName: currentUser.displayName,
      },
      currentUser
    );
    onPreviewEmailTemplate(preview);
  };

  const handleSaveCommitteeHelp = async (e: React.FormEvent) => {
    e.preventDefault();
    setHelpError('');
    setHelpSaved(false);
    try {
      const updated = await helpService.updateCycleHelp(currentUser, helpCycle, {
        sections: helpSections,
        handoverNotes: helpHandoverNotes,
      });
      setHelpSections(updated.sections);
      setHelpHandoverNotes(updated.handoverNotes);
      setHelpSaved(true);
    } catch (err) {
      setHelpError(err instanceof Error ? err.message : 'Unable to save Committee Help content.');
    }
  };

  const handleResetCommitteeHelp = async () => {
    setHelpError('');
    setHelpSaved(false);
    try {
      const def = await helpService.resetCycleHelpToDefault(currentUser, helpCycle);
      setHelpSections(def.sections);
      setHelpHandoverNotes(def.handoverNotes);
      setHelpSaved(true);
    } catch (err) {
      setHelpError(err instanceof Error ? err.message : 'Unable to reset Committee Help content.');
    }
  };

  const inputClass =
    'w-full min-h-[42px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div className="max-w-3xl space-y-6">
      {/* Settings Section Tabs */}
      <div className="inline-flex rounded-xl border border-[#EFE2E8] bg-white p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('general')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'general'
              ? 'bg-[#9E2556] text-white'
              : 'text-[#665B60] hover:text-[#171315]'
          }`}
        >
          Workspace &amp; programme
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('privacy')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'privacy'
              ? 'bg-[#9E2556] text-white'
              : 'text-[#665B60] hover:text-[#171315]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Privacy
        </button>
      </div>

      {activeTab === 'privacy' ? (
        <div className="space-y-6">
          <MyDataPrivacyView
            user={currentUser}
            consent={userConsent}
            notice={privacyNotice}
            ownRequests={ownPrivacyRequests}
            onOpenPrivacyNotice={onOpenPrivacyNotice}
          />

          {/* Chairperson-only Privacy Notice Editor */}
          {permissions.isAdmin && (
            <>
              <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#171315]">
                      POPIA Privacy Notice &amp; Contact (Chairperson only)
                    </h2>
                    <p className="mt-0.5 text-xs text-[#73666B] tabular-nums">
                      Version {privacyNotice.version} · Last updated{' '}
                      {formatDisplayDate(privacyNotice.lastUpdated)} by {privacyNotice.updatedBy}.
                      Changing the version prompts every user to re-accept on next sign-in.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPrivacyNotice}
                    className="text-xs font-semibold text-[#9E2556] hover:underline"
                  >
                    Preview notice
                  </button>
                </div>

                {noticeError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                    {noticeError}
                  </div>
                )}
                {noticeSaved && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Privacy Notice updated ({privacyNotice.version}).</span>
                  </div>
                )}

                <form onSubmit={handleSavePrivacyNotice} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Notice version number
                      </label>
                      <input
                        type="text"
                        value={noticeVersionInput}
                        onChange={(e) => {
                          setNoticeVersionInput(e.target.value);
                          setNoticeSaved(false);
                        }}
                        placeholder="e.g. v1.1"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Privacy contact name
                      </label>
                      <input
                        type="text"
                        value={noticeContactNameInput}
                        onChange={(e) => {
                          setNoticeContactNameInput(e.target.value);
                          setNoticeSaved(false);
                        }}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Privacy contact email
                      </label>
                      <input
                        type="email"
                        value={noticeContactEmailInput}
                        onChange={(e) => {
                          setNoticeContactEmailInput(e.target.value);
                          setNoticeSaved(false);
                        }}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Office / location details
                      </label>
                      <input
                        type="text"
                        value={noticeContactDetailsInput}
                        onChange={(e) => {
                          setNoticeContactDetailsInput(e.target.value);
                          setNoticeSaved(false);
                        }}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Full Privacy Notice text
                    </label>
                    <textarea
                      rows={10}
                      value={noticeTextInput}
                      onChange={(e) => {
                        setNoticeTextInput(e.target.value);
                        setNoticeSaved(false);
                      }}
                      className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end border-t border-[#F3E6EC] pt-4">
                    <button
                      type="submit"
                      className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
                    >
                      Save Privacy Notice
                    </button>
                  </div>
                </form>
              </section>

              {/* Retention Periods & Cycle Archiving */}
              <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#171315]">
                      POPIA Retention Periods &amp; Cycle Archiving
                    </h2>
                    <p className="mt-0.5 text-xs text-[#73666B]">
                      Records past these periods or inside archived mentorship cycles appear in
                      the Chairperson Retention review queue.
                    </p>
                  </div>
                  {onOpenRetentionReview && (
                    <button
                      type="button"
                      onClick={onOpenRetentionReview}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D6DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#9E2556] hover:bg-[#FAF5F7]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Open Retention review
                    </button>
                  )}
                </div>

                {retentionError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                    {retentionError}
                  </div>
                )}
                {retentionSaved && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Retention periods saved.</span>
                  </div>
                )}

                <form onSubmit={handleSaveRetention} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Unsuccessful apps (months)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={retAppsMonths}
                        onChange={(e) => {
                          setRetAppsMonths(e.target.value);
                          setRetentionSaved(false);
                        }}
                        className={`${inputClass} font-mono`}
                      />
                      <p className="mt-1 text-[11px] text-[#85787E]">Default: 6 months</p>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Ended pairings &amp; check-ins (months)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={retPairingsMonths}
                        onChange={(e) => {
                          setRetPairingsMonths(e.target.value);
                          setRetentionSaved(false);
                        }}
                        className={`${inputClass} font-mono`}
                      />
                      <p className="mt-1 text-[11px] text-[#85787E]">Default: 24 months (2 yrs)</p>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Inactive sponsor contacts (months)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={retSponsorsMonths}
                        onChange={(e) => {
                          setRetSponsorsMonths(e.target.value);
                          setRetentionSaved(false);
                        }}
                        className={`${inputClass} font-mono`}
                      />
                      <p className="mt-1 text-[11px] text-[#85787E]">Default: 36 months (3 yrs)</p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] transition-colors cursor-pointer"
                    >
                      Save retention periods
                    </button>
                  </div>
                </form>

                {/* Mentorship Cycle Archiving */}
                <div className="border-t border-[#F3E6EC] pt-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#171315]">
                      Mentorship cycle archiving (read-only lock)
                    </h3>
                    <p className="text-[11px] text-[#73666B]">
                      Archiving a cycle locks its people, applications, pairings, and check-ins
                      as read-only and queues its records for retention review.
                    </p>
                  </div>

                  {archiveSaved && (
                    <div className="rounded-lg bg-[#ECF7F1] border border-[#BDE5CE] px-3 py-2 text-xs text-[#176840]">
                      {archiveSaved}
                    </div>
                  )}

                  <div className="divide-y divide-[#F3E6EC] rounded-xl border border-[#EFE2E8]">
                    {mentorshipSettings.cycles.map((cycle) => {
                      const isArchived = (mentorshipSettings.archivedCycles ?? []).includes(
                        cycle
                      );
                      return (
                        <div
                          key={cycle}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#171315]">{cycle}</span>
                            {isArchived ? (
                              <span className="px-2 py-0.5 rounded-md bg-[#F3EFF1] text-[#594A51] border border-[#DFD5DA] text-[11px] font-medium">
                                Archived · Read-only
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-[#ECF7F1] text-[#176840] border border-[#BDE5CE] text-[11px] font-medium">
                                Active
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleCycleArchive(cycle)}
                            className="px-3 py-1 rounded-lg border border-[#EAD9E0] bg-white text-xs font-semibold text-[#352C30] hover:border-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
                          >
                            {isArchived ? 'Unarchive cycle' : 'Archive cycle'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      ) : (
        <>
      {/* Committee Member Profile */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            Your profile & access
          </h2>
          <p className="mt-0.5 text-xs text-[#73666B]">
            Your role controls editing rights across Sponsors and the Mentorship programme.
          </p>
        </div>

        {profileError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {profileError}
          </div>
        )}

        {profileSaved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Profile saved.</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <p className="mb-1.5 block text-xs font-medium text-[#473E42]">Role</p>
            <div className="flex min-h-[42px] items-center justify-between rounded-xl border border-[#EFE2E8] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315]">
              <span>{user?.role}</span>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  permissions.isAdmin || permissions.canManageMentorship
                    ? 'bg-[#FDF0F5] text-[#9E2556]'
                    : 'bg-white text-[#665B60]'
                }`}
              >
                {user ? getRoleAccessLabel(user.role) : 'View only'}
              </span>
            </div>
          </div>

          <div className="sm:col-span-2 rounded-xl border border-[#F3E6EC] bg-[#FAF6F8] px-4 py-3 text-xs text-[#665B60]">
            <span className="font-medium text-[#171315]">Permissions: </span>
            {permissions.roleSummary}
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] pt-4">
            <span className="text-xs text-[#73666B]">
              Signed in as <span className="font-medium text-[#171315]">{user?.email}</span>
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
              >
                Sign out
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save name'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Mentorship Programme Settings */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Mentorship programme settings
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Configure mentor capacity warnings and check-in overdue thresholds across cycles.
            </p>
          </div>
          <HeartHandshake className="h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
        </div>

        {mentorshipError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {mentorshipError}
          </div>
        )}

        {mentorshipSaved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Mentorship settings saved.</span>
          </div>
        )}

        <form
          onSubmit={handleSaveMentorshipProgramme}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div>
            <label
              htmlFor="max-mentees-mentor"
              className="mb-1.5 block text-xs font-medium text-[#473E42]"
            >
              Max mentees per mentor
            </label>
            <input
              id="max-mentees-mentor"
              type="number"
              min={1}
              max={12}
              disabled={!permissions.canManageMentorshipSettings}
              value={maxMenteesInput}
              onChange={(e) => {
                setMaxMenteesInput(e.target.value);
                setMentorshipSaved(false);
              }}
              className={`${inputClass} font-mono disabled:opacity-65`}
            />
            <p className="mt-1 text-[11px] text-[#85787E]">
              Triggers capacity warnings in Pairings & Suggested Matches (default 2).
            </p>
          </div>

          <div>
            <label
              htmlFor="overdue-days-threshold"
              className="mb-1.5 block text-xs font-medium text-[#473E42]"
            >
              Check-in overdue threshold (days)
            </label>
            <input
              id="overdue-days-threshold"
              type="number"
              min={7}
              max={180}
              disabled={!permissions.canManageMentorshipSettings}
              value={overdueDaysInput}
              onChange={(e) => {
                setOverdueDaysInput(e.target.value);
                setMentorshipSaved(false);
              }}
              className={`${inputClass} font-mono disabled:opacity-65`}
            />
            <p className="mt-1 text-[11px] text-[#85787E]">
              Active pairings without a check-in within this window appear in the Overdue queue
              (default 30).
            </p>
          </div>

          {/* Eligibility Criteria (Chairperson editable, shown as guidance on Public Form) */}
          <div className="sm:col-span-2 border-t border-[#F3E6EC] pt-4 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-[#171315]">
                Eligibility criteria (shown on public application form)
              </h3>
              <p className="text-[11px] text-[#73666B]">
                Only the Chairperson can modify programme eligibility thresholds.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="min-student-mentor-year"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Min student mentor year
                </label>
                <input
                  id="min-student-mentor-year"
                  type="number"
                  min={1}
                  max={7}
                  disabled={!permissions.isAdmin}
                  value={minStudentYearInput}
                  onChange={(e) => {
                    setMinStudentYearInput(e.target.value);
                    setMentorshipSaved(false);
                  }}
                  className={`${inputClass} font-mono disabled:opacity-65`}
                />
              </div>

              <div>
                <label
                  htmlFor="min-industry-exp"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Min industry yrs experience
                </label>
                <input
                  id="min-industry-exp"
                  type="number"
                  min={0}
                  max={40}
                  step="0.5"
                  disabled={!permissions.isAdmin}
                  value={minIndustryExpInput}
                  onChange={(e) => {
                    setMinIndustryExpInput(e.target.value);
                    setMentorshipSaved(false);
                  }}
                  className={`${inputClass} font-mono disabled:opacity-65`}
                />
              </div>

              <div>
                <label
                  htmlFor="min-checkins-term"
                  className="mb-1.5 block text-xs font-medium text-[#473E42]"
                >
                  Min check-ins per term
                </label>
                <input
                  id="min-checkins-term"
                  type="number"
                  min={1}
                  max={20}
                  disabled={!permissions.isAdmin}
                  value={minCheckInsTermInput}
                  onChange={(e) => {
                    setMinCheckInsTermInput(e.target.value);
                    setMentorshipSaved(false);
                  }}
                  className={`${inputClass} font-mono disabled:opacity-65`}
                />
              </div>
            </div>
          </div>

          {permissions.canManageMentorshipSettings ? (
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] pt-4">
              <button
                type="button"
                onClick={() => void onResetMentorshipSampleData()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restore sample mentorship data
              </button>

              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
              >
                Save mentorship rules
              </button>
            </div>
          ) : (
            <p className="sm:col-span-2 text-xs text-[#85787E]">
              Mentorship rules can only be updated by the Chairperson or Mentorship Lead.
            </p>
          )}
        </form>
      </section>

      {/* Mentorship Code of Conduct */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Mentorship Code of Conduct
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Displayed on the public application form. Last updated{' '}
              {formatDateTimeDisplay(mentorshipSettings.codeOfConduct.updatedAt)} by{' '}
              {mentorshipSettings.codeOfConduct.updatedBy}.
            </p>
          </div>
          <ShieldCheck className="h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
        </div>

        {cocError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {cocError}
          </div>
        )}

        {cocSaved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Code of Conduct updated ({mentorshipSettings.codeOfConduct.version}).</span>
          </div>
        )}

        <form onSubmit={handleSaveCodeOfConduct} className="space-y-4">
          <div>
            <label htmlFor="settings-coc-version" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Version label
            </label>
            <input
              id="settings-coc-version"
              type="text"
              disabled={!permissions.canManageMentorshipSettings}
              value={cocVersionInput}
              onChange={(e) => {
                setCocVersionInput(e.target.value);
                setCocSaved(false);
              }}
              placeholder="e.g. v1.0 (2026/27)"
              className={`${inputClass} font-mono disabled:opacity-65`}
            />
          </div>

          <div>
            <label htmlFor="settings-coc-text" className="mb-1.5 block text-xs font-medium text-[#473E42]">
              Full Code of Conduct text
            </label>
            <textarea
              id="settings-coc-text"
              rows={9}
              disabled={!permissions.canManageMentorshipSettings}
              value={cocTextInput}
              onChange={(e) => {
                setCocTextInput(e.target.value);
                setCocSaved(false);
              }}
              className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none disabled:opacity-65"
            />
          </div>

          {permissions.canManageMentorshipSettings ? (
            <div className="flex justify-end border-t border-[#F3E6EC] pt-4">
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
              >
                Save Code of Conduct
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#85787E]">
              Only Chairperson and Mentorship Lead can edit the Mentorship Code of Conduct.
            </p>
          )}
        </form>
      </section>

      {/* Team Access & Chairperson Admin Passcode (Chairperson only) */}
      {permissions.canManageRoles && (
        <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Committee access & roles
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Chairperson has full Admin rights. Mentorship Lead manages the Mentorship menus
                only. Committee has view-only access (Follow-ups hidden).
              </p>
            </div>
            <Shield className="h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
          </div>

          {roleMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
              {roleMessage}
            </div>
          )}

          <div className="divide-y divide-[#F3E6EC] rounded-xl border border-[#EFE2E8]">
            {committeeMembers.map((member) => (
              <div
                key={member.uid}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#171315] truncate">
                    {member.displayName}
                    {member.uid === user?.uid ? ' (You)' : ''}
                  </p>
                  <p className="text-[11px] text-[#85787E] truncate">{member.email}</p>
                </div>

                <select
                  aria-label={`Role for ${member.displayName}`}
                  value={member.role}
                  onChange={(e) =>
                    void handleRoleChange(member.uid, e.target.value as CommitteeRole)
                  }
                  className="rounded-lg border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
                >
                  {COMMITTEE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === 'Chairperson'
                        ? 'Chairperson (Admin)'
                        : r === 'Treasurer'
                          ? 'Treasurer (Invoices & Proofs)'
                          : r === 'Sponsorship Officer'
                            ? 'Sponsorship Officer (Docs, Reports & Renewals)'
                            : r === 'Mentorship Lead'
                              ? 'Mentorship Lead (Mentorship Only)'
                              : 'Committee (View only)'}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSavePasscode}
            className="flex flex-col gap-3 border-t border-[#F3E6EC] pt-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="admin-passcode"
                className="mb-1 block text-xs font-medium text-[#473E42]"
              >
                Chairperson signup passcode
              </label>
              <input
                id="admin-passcode"
                type="text"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className={`${inputClass} font-mono text-xs`}
              />
              <p className="mt-1 text-[11px] text-[#85787E]">
                Protects Admin registration so committee members join in View-only mode.
              </p>
            </div>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer shrink-0"
            >
              {passcodeSaved ? 'Passcode saved' : 'Update passcode'}
            </button>
          </form>
        </section>
      )}

      {/* Notification Email Templates (Chairperson only) */}
      {permissions.canManageEmailTemplates && (
        <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Notification email templates (Chairperson only)
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Customise reminder subjects and bodies. Dispatches respect POPIA programme email consent.
              </p>
            </div>
            {onOpenNotificationSettings && (
              <button
                type="button"
                onClick={onOpenNotificationSettings}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>My notification preferences</span>
              </button>
            )}
          </div>

          {tplError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {tplError}
            </div>
          )}
          {tplSaved && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Email template saved.</span>
            </div>
          )}

          <form onSubmit={handleSaveEmailTemplate} className="space-y-4">
            <div>
              <label htmlFor="email-tpl-select" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Select notification template
              </label>
              <select
                id="email-tpl-select"
                value={selectedTemplateType}
                onChange={(e) => setSelectedTemplateType(e.target.value as NotificationType)}
                className={inputClass}
              >
                {emailTemplates.map((tpl) => (
                  <option key={tpl.type} value={tpl.type}>
                    {tpl.label} ({tpl.audience})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="email-tpl-subject" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Email subject
              </label>
              <input
                id="email-tpl-subject"
                type="text"
                value={tplSubjectInput}
                onChange={(e) => {
                  setTplSubjectInput(e.target.value);
                  setTplSaved(false);
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="email-tpl-body" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                Email body (tokens: {'{{recipientName}} {{title}} {{message}} {{senderName}}'})
              </label>
              <textarea
                id="email-tpl-body"
                rows={6}
                value={tplBodyInput}
                onChange={(e) => {
                  setTplBodyInput(e.target.value);
                  setTplSaved(false);
                }}
                className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3E6EC] pt-4">
              {onPreviewEmailTemplate && (
                <button
                  type="button"
                  onClick={handlePreviewSelectedTemplate}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview email</span>
                </button>
              )}
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
              >
                Save template
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Chairperson-only Committee Help & Handover Pack Editor */}
      {permissions.canEditHelpGuide && (
        <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315] flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
                <span>Committee Help &amp; Handover Pack (per cycle)</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Edit cycle-specific committee help sections and handover notes. Changes update the
                Help page and Handover Pack PDF immediately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="settings-help-cycle" className="sr-only">
                Help cycle
              </label>
              <select
                id="settings-help-cycle"
                value={helpCycle}
                onChange={(e) => setHelpCycle(e.target.value)}
                className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs font-medium text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
              >
                {mentorshipSettings.cycles.map((c) => (
                  <option key={c} value={c}>
                    Cycle {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  downloadHandoverPackPdf(
                    {
                      ...helpService.getHelpForCycle(helpCycle),
                      sections: helpSections,
                      handoverNotes: helpHandoverNotes,
                    },
                    mentorshipSettings
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#9E2556] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                <span>Download handover pack (PDF)</span>
              </button>
            </div>
          </div>

          {helpError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {helpError}
            </div>
          )}
          {helpSaved && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Saved Committee Help &amp; handover notes for {helpCycle}.</span>
            </div>
          )}

          <form onSubmit={handleSaveCommitteeHelp} className="space-y-4">
            <div>
              <label
                htmlFor="settings-help-handover-notes"
                className="mb-1.5 block text-xs font-medium text-[#473E42]"
              >
                Cycle {helpCycle} handover notes (shown at top of Help &amp; Handover Pack PDF)
              </label>
              <textarea
                id="settings-help-handover-notes"
                rows={4}
                value={helpHandoverNotes}
                onChange={(e) => {
                  setHelpHandoverNotes(e.target.value);
                  setHelpSaved(false);
                }}
                className="w-full rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              {helpSections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]/60 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9E2556]">
                      Section {idx + 1} · Roles: {sec.roles.join(', ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#473E42]">
                        Title
                      </label>
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHelpSections((prev) =>
                            prev.map((item) => (item.id === sec.id ? { ...item, title: val } : item))
                          );
                          setHelpSaved(false);
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#473E42]">
                        Short summary
                      </label>
                      <input
                        type="text"
                        value={sec.summary}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHelpSections((prev) =>
                            prev.map((item) =>
                              item.id === sec.id ? { ...item, summary: val } : item
                            )
                          );
                          setHelpSaved(false);
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs text-[#171315] focus:border-[#B83268] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#473E42]">
                      Guidance content
                    </label>
                    <textarea
                      rows={4}
                      value={sec.body}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHelpSections((prev) =>
                          prev.map((item) => (item.id === sec.id ? { ...item, body: val } : item))
                        );
                        setHelpSaved(false);
                      }}
                      className="w-full rounded-lg border border-[#EAD9E0] bg-white px-3 py-2 text-xs leading-relaxed text-[#171315] focus:border-[#B83268] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F3E6EC] pt-4">
              <button
                type="button"
                onClick={() => void handleResetCommitteeHelp()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset {helpCycle} defaults</span>
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
              >
                Save Committee Help ({helpCycle})
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Firebase Connection Readiness */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Firebase readiness
            </h2>
            <p className="mt-0.5 text-xs text-[#73666B]">
              Auth, Firestore repositories, and file storage adapters are decoupled for direct
              Firebase wiring.
            </p>
          </div>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              firebaseConfigured
                ? 'bg-[#EDF7F2] text-[#215E40]'
                : 'bg-[#FDF0F5] text-[#9E2556]'
            }`}
          >
            {firebaseConfigured ? 'Firebase env detected' : 'Local storage mode'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#F3E6EC] pt-4 sm:grid-cols-2 text-xs">
          <div className="space-y-1">
            <p className="font-medium text-[#171315]">Planned Firestore collections &amp; Storage</p>
            <p className="font-mono text-[#665B60]">/{FIRESTORE_COLLECTIONS.USERS}/{'{uid}'}</p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.SPONSORS}/{'{sponsorId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.SPONSOR_DOCUMENTS}/{'{docId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.SPONSOR_REPORTS}/{'{reportId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.NOTIFICATIONS}/{'{notificationId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.EMAIL_TEMPLATES}/{'{type}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.MENTORSHIP_PEOPLE}/{'{personId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.MENTORSHIP_PAIRINGS}/{'{pairingId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.MENTORSHIP_CHECKINS}/{'{checkInId}'}
            </p>
            <p className="font-mono text-[#665B60]">
              /{FIRESTORE_COLLECTIONS.PRIVACY_REQUESTS}/{'{requestId}'}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-medium text-[#171315]">Adapter modules</p>
            <p className="font-mono text-[#665B60]">src/firebase/config.ts</p>
            <p className="font-mono text-[#665B60]">src/services/authService.ts</p>
            <p className="font-mono text-[#665B60]">src/services/storageService.ts</p>
            <p className="font-mono text-[#665B60]">src/services/documentRepository.ts</p>
            <p className="font-mono text-[#665B60]">src/services/reportRepository.ts</p>
            <p className="font-mono text-[#665B60]">src/services/notificationService.ts</p>
            <p className="font-mono text-[#665B60]">src/services/sponsorRepository.ts</p>
            <p className="font-mono text-[#665B60]">src/services/mentorshipRepository.ts</p>
            <p className="font-mono text-[#665B60]">src/services/privacyRepository.ts</p>
            {firebaseConfigured && (
              <p className="pt-1 font-mono text-[#215E40]">
                Project ID: {firebaseConfig.projectId}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Local Data Management */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            Sponsor data ({sponsorCount} {sponsorCount === 1 ? 'sponsor' : 'sponsors'})
          </h2>
          <p className="mt-0.5 text-xs text-[#73666B]">
            Export a full CSV backup (including contacts and outreach history).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            Export backup CSV
          </button>

          {permissions.canResetOrClearWorkspace && (
            <>
              <button
                type="button"
                onClick={() => void onResetSampleData()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restore sample sponsors
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                disabled={sponsorCount === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear all sponsors
              </button>
            </>
          )}
        </div>

        {!permissions.canResetOrClearWorkspace && (
          <p className="text-xs text-[#85787E]">
            Sponsor workspace edits, imports, and resets are restricted to the Chairperson (Admin).
          </p>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all sponsor records?"
        description="This will remove every sponsor and contact log saved in this browser. Export a backup CSV first if you want to keep a copy."
        confirmLabel="Clear all"
        onConfirm={async () => {
          await onClearAllSponsors();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
        </>
      )}
    </div>
  );
}
