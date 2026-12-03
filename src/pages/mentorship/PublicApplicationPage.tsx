import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { FloatingFeedbackWidget } from '../../components/feedback/FloatingFeedbackWidget';
import { PrivacyFooter } from '../../components/privacy/PrivacyFooter';
import { WimLogo } from '../../components/WimLogo';
import { mentorshipRepository } from '../../services/mentorshipRepository';
import { privacyRepository } from '../../services/privacyRepository';
import {
  MENTOR_HELP_AREAS,
  MENTOR_TYPES,
  MentorHelpArea,
  MentorType,
  MentorshipRole,
  PREFERRED_CONTACT_METHODS,
  PreferredContactMethod,
  PublicApplicationReceipt,
} from '../../types/mentorship';
import { PrivacyNoticeConfig } from '../../types/privacy';
import { isValidHttpUrl } from '../../utils/formatters';
import { formatDateTimeDisplay, parseInterestsInput } from '../../utils/mentorship';
import { navigateToPath } from '../../utils/navigation';
import { PrivacyNoticePage } from '../PrivacyNoticePage';

interface PublicApplicationPageProps {
  isPreview?: boolean;
  cycleOverride?: string;
  onBack?: () => void;
  onSubmitted?: (receipt: PublicApplicationReceipt) => void;
  onOpenPrivacy?: () => void;
}

export function PublicApplicationPage({
  isPreview = false,
  cycleOverride,
  onBack,
  onSubmitted,
  onOpenPrivacy,
}: PublicApplicationPageProps) {
  const [config, setConfig] = useState(() => mentorshipRepository.getPublicApplicationConfig());
  const [archivedCycles, setArchivedCycles] = useState<string[]>(['2024/25']);
  const [privacyNotice, setPrivacyNotice] = useState<PrivacyNoticeConfig>(() =>
    privacyRepository.getPrivacyNotice()
  );
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const activeCycle = cycleOverride || config.activeCycle;
  const isCycleArchived = archivedCycles.includes(activeCycle);

  useEffect(() => {
    setConfig(mentorshipRepository.getPublicApplicationConfig());
    const unsubSettings = mentorshipRepository.subscribeSettings((settings) => {
      setConfig({
        activeCycle: settings.activeCycle,
        eligibility: settings.eligibility,
        codeOfConduct: settings.codeOfConduct,
      });
      setArchivedCycles(settings.archivedCycles ?? ['2024/25']);
    });
    const unsubNotice = privacyRepository.subscribePrivacyNotice(setPrivacyNotice);
    return () => {
      unsubSettings();
      unsubNotice();
    };
  }, []);

  const [activeTab, setActiveTab] = useState<MentorshipRole>('mentee');

  // Shared fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [fieldDiscipline, setFieldDiscipline] = useState('');
  const [interestsRaw, setInterestsRaw] = useState('');
  const [availability, setAvailability] = useState('');

  // Mentee-specific fields
  const [studentNumber, setStudentNumber] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [goals, setGoals] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>('WhatsApp');
  const [comfortableWithAnyGender, setComfortableWithAnyGender] = useState<boolean | null>(true);

  // Mentor-specific fields
  const [mentorType, setMentorType] = useState<MentorType>('industry professional');
  const [currentYearOrEmployerTitle, setCurrentYearOrEmployerTitle] = useState('');
  const [linkedInUrl, setLinkedInUrl] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('3');
  const [helpAreas, setHelpAreas] = useState<MentorHelpArea[]>(['career paths', 'CVs']);
  const [whyMentor, setWhyMentor] = useState('');

  // Compliance & duplicate checks
  const [codeExpanded, setCodeExpanded] = useState(false);
  const [codeAccepted, setCodeAccepted] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [programmeEmailsConsent, setProgrammeEmailsConsent] = useState(false);
  const [anonymisedReportsConsent, setAnonymisedReportsConsent] = useState(false);
  const [duplicateEmailWarning, setDuplicateEmailWarning] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<PublicApplicationReceipt | null>(null);

  const checkEmailDuplicate = (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setDuplicateEmailWarning(false);
      return false;
    }
    const exists = mentorshipRepository.checkApplicationEmailExists(trimmed, activeCycle);
    setDuplicateEmailWarning(exists);
    return exists;
  };

  const resetForm = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setFieldDiscipline('');
    setInterestsRaw('');
    setAvailability('');
    setStudentNumber('');
    setYearOfStudy('');
    setGoals('');
    setPreferredContactMethod('WhatsApp');
    setComfortableWithAnyGender(true);
    setMentorType('industry professional');
    setCurrentYearOrEmployerTitle('');
    setLinkedInUrl('');
    setYearsOfExperience('3');
    setHelpAreas(['career paths', 'CVs']);
    setWhyMentor('');
    setCodeAccepted(false);
    setConsentAccepted(false);
    setProgrammeEmailsConsent(false);
    setAnonymisedReportsConsent(false);
    setDuplicateEmailWarning(false);
    setError('');
    setReceipt(null);
  };

  const toggleHelpArea = (area: MentorHelpArea) => {
    setHelpAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please provide a valid email address.');
      return;
    }
    if (checkEmailDuplicate(normalizedEmail)) {
      setError(
        `An application for ${normalizedEmail} already exists in ${activeCycle}. Duplicate submissions are blocked.`
      );
      return;
    }

    if (activeTab === 'mentee') {
      if (!studentNumber.trim()) {
        setError('Please enter your Wits student number.');
        return;
      }
      if (!yearOfStudy.trim()) {
        setError('Please select or enter your year of study.');
        return;
      }
      if (!fieldDiscipline.trim()) {
        setError('Please enter your programme / discipline.');
        return;
      }
      if (!goals.trim()) {
        setError('Please tell us what you want from a mentor.');
        return;
      }
      if (comfortableWithAnyGender === null) {
        setError('Please indicate whether you are comfortable with a mentor of any gender.');
        return;
      }
    } else {
      if (!currentYearOrEmployerTitle.trim()) {
        setError('Please enter your current year of study or employer and job title.');
        return;
      }
      if (linkedInUrl.trim() && !isValidHttpUrl(linkedInUrl.trim())) {
        setError('LinkedIn URL must be a valid link starting with http:// or https://.');
        return;
      }
      const parsedExp = Number(yearsOfExperience);
      if (!Number.isFinite(parsedExp) || parsedExp < 0) {
        setError('Please enter a valid number of years of experience.');
        return;
      }
      if (helpAreas.length === 0) {
        setError('Please select at least one area you can help mentees with.');
        return;
      }
      if (!whyMentor.trim()) {
        setError('Please tell us why you want to mentor.');
        return;
      }
    }

    if (!codeAccepted) {
      setError('Please read and accept the Mentorship Code of Conduct.');
      return;
    }
    if (!consentAccepted) {
      setError('Please consent to WIM storing your application details for the programme.');
      return;
    }

    setSubmitting(true);
    try {
      const createdReceipt = await mentorshipRepository.submitPublicApplication({
        role: activeTab,
        cycle: activeCycle,
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        availability: availability.trim(),
        fieldDiscipline: fieldDiscipline.trim(),
        interests: parseInterestsInput(interestsRaw),
        studentNumber: studentNumber.trim(),
        yearOfStudy: yearOfStudy.trim(),
        goals: goals.trim(),
        preferredContactMethod,
        comfortableAnyGender: comfortableWithAnyGender ?? true,
        mentorType,
        currentYearOrEmployerTitle: currentYearOrEmployerTitle.trim(),
        linkedInUrl: linkedInUrl.trim(),
        yearsOfExperience: Math.max(0, Number(yearsOfExperience) || 0),
        helpAreas,
        whyMentor: whyMentor.trim(),
        codeOfConductAccepted: codeAccepted,
        detailsStorageConsentAccepted: consentAccepted,
        privacyNoticeVersion: privacyNotice.version,
        programmeEmailsConsent,
        anonymisedReportsConsent,
      });
      setReceipt(createdReceipt);
      onSubmitted?.(createdReceipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your application.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[42px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  const handleBackNavigation = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigateToPath('/');
  };

  const openPrivacy = () => {
    if (onOpenPrivacy) {
      onOpenPrivacy();
    } else {
      setPrivacyModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF5F7] text-[#171315] flex flex-col">
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 0%, rgba(236, 185, 206, 0.32) 0%, rgba(250, 245, 247, 0) 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Top bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackNavigation}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPreview ? 'Close preview' : 'Sign in'}</span>
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#EFE2E8] bg-white/90 px-3 py-1.5 font-mono text-xs font-medium text-[#9E2556]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isPreview ? `Public Form Preview · ${activeCycle}` : `Cycle ${activeCycle}`}
          </span>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-white bg-white/95 p-6 sm:p-8 shadow-[0_24px_60px_-20px_rgba(140,45,85,0.14),0_1px_3px_rgba(23,19,21,0.04)] space-y-6">
          <div className="flex flex-col items-center text-center">
            <WimLogo size={36} />
            <h1 className="mt-3 font-display text-xl font-semibold tracking-tight text-[#171315]">
              WIM Mentorship Application ({activeCycle})
            </h1>
            <p className="mt-1 max-w-lg text-xs leading-relaxed text-[#665B60]">
              Women in Mining (WIM) at Wits connects mining, metallurgy, and geology students with
              senior peers, postgraduate researchers, alumni, and industry leaders.
            </p>
          </div>

          {/* Cycle archived notice */}
          {isCycleArchived && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              Cycle <strong>{activeCycle}</strong> is archived and closed to new applications.
            </div>
          )}

          {/* Eligibility Guidance Banner */}
          <div className="rounded-2xl border border-[#F2DCE6] bg-[#FFF8FB] px-4 py-3.5 text-xs text-[#473E42] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#9E2556]">
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Programme eligibility & cadence guidelines</span>
            </div>
            <p className="leading-relaxed text-[#665B60]">
              Student mentors should normally be in{' '}
              <strong className="text-[#171315]">
                Year {config.eligibility.minStudentMentorYear}+
              </strong>{' '}
              (or postgraduate), while industry mentors should have at least{' '}
              <strong className="text-[#171315]">
                {config.eligibility.minIndustryMentorYearsExperience} year
                {config.eligibility.minIndustryMentorYearsExperience === 1 ? '' : 's'}
              </strong>{' '}
              of work experience. Active pairs commit to at least{' '}
              <strong className="text-[#171315]">
                {config.eligibility.minCheckInsPerTerm} check-in
                {config.eligibility.minCheckInsPerTerm === 1 ? '' : 's'} per term
              </strong>
              .
            </p>
          </div>

          {receipt ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-emerald-950">
                Application received
              </h2>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-emerald-900">
                Thank you, <strong>{receipt.fullName}</strong>. Your{' '}
                <strong className="capitalize">{receipt.role}</strong> application for the{' '}
                <strong>{receipt.cycle}</strong> cycle has been submitted with status{' '}
                <strong>Applied</strong>. The WIM Chairperson or Mentorship Lead will review your
                application and follow up by email.
              </p>
              <div className="mx-auto max-w-md rounded-xl border border-emerald-200 bg-white/80 px-4 py-2.5 text-[11px] text-emerald-900">
                Code of Conduct agreed: <strong>{receipt.codeOfConductVersion}</strong> on{' '}
                {formatDateTimeDisplay(receipt.codeOfConductAcceptedAt)}
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="min-h-[38px] rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100/60 cursor-pointer"
                >
                  Submit another application
                </button>
                <button
                  type="button"
                  onClick={handleBackNavigation}
                  className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
                >
                  {isPreview ? 'Return to tracker' : 'Back to sign in'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Role Tabs */}
              <div
                role="tablist"
                aria-label="Application type"
                className="grid grid-cols-2 rounded-2xl bg-[#F3EAEE] p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'mentee'}
                  onClick={() => {
                    setActiveTab('mentee');
                    setError('');
                  }}
                  className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'mentee'
                      ? 'bg-white text-[#9E2556] shadow-xs'
                      : 'text-[#665B60] hover:text-[#171315]'
                  }`}
                >
                  Apply as a Mentee
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'mentor'}
                  onClick={() => {
                    setActiveTab('mentor');
                    setError('');
                  }}
                  className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'mentor'
                      ? 'bg-white text-[#9E2556] shadow-xs'
                      : 'text-[#665B60] hover:text-[#171315]'
                  }`}
                >
                  Apply as a Mentor
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
                >
                  {error}
                </div>
              )}

              {duplicateEmailWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Application already exists for this email</p>
                    <p className="mt-0.5 text-amber-900">
                      An application or mentorship record using <strong>{email.trim()}</strong> is
                      already on file for {activeCycle}. Please contact the WIM committee if you
                      need to update an existing submission.
                    </p>
                  </div>
                </div>
              )}

              {/* Mentee Form Fields */}
              {activeTab === 'mentee' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="app-mentee-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Full name *
                      </label>
                      <input
                        id="app-mentee-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Ayanda Sithole"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-student-num" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Wits student number *
                      </label>
                      <input
                        id="app-mentee-student-num"
                        type="text"
                        required
                        value={studentNumber}
                        onChange={(e) => setStudentNumber(e.target.value)}
                        placeholder="e.g. 2610482"
                        className={`${inputClass} font-mono`}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Wits email *
                      </label>
                      <input
                        id="app-mentee-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (duplicateEmailWarning) setDuplicateEmailWarning(false);
                        }}
                        onBlur={(e) => checkEmailDuplicate(e.target.value)}
                        placeholder="studentnumber@students.wits.ac.za"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-phone" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Phone / WhatsApp number
                      </label>
                      <input
                        id="app-mentee-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+27 00 000 0000"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-year" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Year of study *
                      </label>
                      <select
                        id="app-mentee-year"
                        required
                        value={yearOfStudy}
                        onChange={(e) => setYearOfStudy(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Select year of study...</option>
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year / Honours">4th Year / Honours</option>
                        <option value="Postgraduate">Postgraduate</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="app-mentee-programme" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Programme / discipline *
                      </label>
                      <input
                        id="app-mentee-programme"
                        type="text"
                        required
                        value={fieldDiscipline}
                        onChange={(e) => setFieldDiscipline(e.target.value)}
                        placeholder="e.g. Mining Engineering, Metallurgy, Geology"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-availability" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Availability
                      </label>
                      <input
                        id="app-mentee-availability"
                        type="text"
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                        placeholder="e.g. Weekday afternoons, Campus hours"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentee-contact" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Preferred contact method *
                      </label>
                      <select
                        id="app-mentee-contact"
                        value={preferredContactMethod}
                        onChange={(e) =>
                          setPreferredContactMethod(e.target.value as PreferredContactMethod)
                        }
                        className={inputClass}
                      >
                        {PREFERRED_CONTACT_METHODS.map((method) => (
                          <option key={method} value={method}>
                            {method}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-mentee-interests" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Interests & topics (comma-separated)
                    </label>
                    <input
                      id="app-mentee-interests"
                      type="text"
                      value={interestsRaw}
                      onChange={(e) => setInterestsRaw(e.target.value)}
                      placeholder="e.g. Mine planning, Vacation work, CVs, ESG"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="app-mentee-goals" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Goals — what do you want from a mentor? *
                    </label>
                    <textarea
                      id="app-mentee-goals"
                      rows={3}
                      required
                      value={goals}
                      onChange={(e) => setGoals(e.target.value)}
                      placeholder="Share your academic, vac-work, or career goals..."
                      className={`${inputClass} min-h-[84px]`}
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Are you comfortable being matched with a mentor of any gender? *
                    </span>
                    <div className="grid grid-cols-2 gap-2.5 sm:max-w-xs">
                      {[
                        { label: 'Yes', value: true },
                        { label: 'No', value: false },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setComfortableWithAnyGender(opt.value)}
                          className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            comfortableWithAnyGender === opt.value
                              ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                              : 'border-[#EAD9E0] bg-[#FAF6F8] text-[#665B60] hover:border-[#D9B8C6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Mentor Form Fields */
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="app-mentor-name" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Full name *
                      </label>
                      <input
                        id="app-mentor-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Nomsa Dlamini"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-email" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Email address *
                      </label>
                      <input
                        id="app-mentor-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (duplicateEmailWarning) setDuplicateEmailWarning(false);
                        }}
                        onBlur={(e) => checkEmailDuplicate(e.target.value)}
                        placeholder="name@company.co.za"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-phone" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Phone / WhatsApp
                      </label>
                      <input
                        id="app-mentor-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+27 00 000 0000"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-type" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Mentor category *
                      </label>
                      <select
                        id="app-mentor-type"
                        value={mentorType}
                        onChange={(e) => setMentorType(e.target.value as MentorType)}
                        className={`${inputClass} capitalize`}
                      >
                        {MENTOR_TYPES.map((type) => (
                          <option key={type} value={type} className="capitalize">
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="app-mentor-current" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        {mentorType === 'senior student' || mentorType === 'postgraduate'
                          ? 'Current year & degree *'
                          : 'Employer & job title *'}
                      </label>
                      <input
                        id="app-mentor-current"
                        type="text"
                        required
                        value={currentYearOrEmployerTitle}
                        onChange={(e) => setCurrentYearOrEmployerTitle(e.target.value)}
                        placeholder={
                          mentorType === 'senior student' || mentorType === 'postgraduate'
                            ? 'e.g. 4th Year BSc Mining Engineering'
                            : 'e.g. Senior Mine Planner · Example Mining SA'
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-field" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Field / discipline
                      </label>
                      <input
                        id="app-mentor-field"
                        type="text"
                        value={fieldDiscipline}
                        onChange={(e) => setFieldDiscipline(e.target.value)}
                        placeholder="e.g. Mining Engineering, Metallurgy, Geology"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-linkedin" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        LinkedIn profile URL
                      </label>
                      <input
                        id="app-mentor-linkedin"
                        type="url"
                        value={linkedInUrl}
                        onChange={(e) => setLinkedInUrl(e.target.value)}
                        placeholder="https://www.linkedin.com/in/..."
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="app-mentor-exp" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Years of experience *
                      </label>
                      <input
                        id="app-mentor-exp"
                        type="number"
                        min={0}
                        max={60}
                        step="0.5"
                        required
                        value={yearsOfExperience}
                        onChange={(e) => setYearsOfExperience(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Areas you can help mentees with *
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {MENTOR_HELP_AREAS.map((area) => {
                        const selected = helpAreas.includes(area);
                        return (
                          <button
                            key={area}
                            type="button"
                            onClick={() => toggleHelpArea(area)}
                            className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                                : 'border-[#EAD9E0] bg-[#FAF6F8] text-[#665B60] hover:border-[#D9B8C6]'
                            }`}
                          >
                            {area}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="app-mentor-availability" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Availability
                      </label>
                      <input
                        id="app-mentor-availability"
                        type="text"
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                        placeholder="e.g. Weekday evenings / Virtual"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="app-mentor-interests" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                        Additional topics / interests (comma-separated)
                      </label>
                      <input
                        id="app-mentor-interests"
                        type="text"
                        value={interestsRaw}
                        onChange={(e) => setInterestsRaw(e.target.value)}
                        placeholder="e.g. Rock mechanics, ESG, Leadership"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-mentor-why" className="mb-1.5 block text-xs font-medium text-[#473E42]">
                      Why do you want to mentor? *
                    </label>
                    <textarea
                      id="app-mentor-why"
                      rows={3}
                      required
                      value={whyMentor}
                      onChange={(e) => setWhyMentor(e.target.value)}
                      placeholder="Share your motivation and how you hope to support a Wits WIM student..."
                      className={`${inputClass} min-h-[84px]`}
                    />
                  </div>
                </div>
              )}

              {/* Expandable Code of Conduct + Compliance Checkboxes */}
              <div className="rounded-2xl border border-[#EFE2E8] bg-[#FAF6F8] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
                    <ShieldCheck className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
                    <span>
                      WIM Mentorship Code of Conduct ({config.codeOfConduct.version})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCodeExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#9E2556] hover:border-[#B83268] transition-colors cursor-pointer"
                  >
                    <span>{codeExpanded ? 'Hide full text' : 'Read full Code of Conduct'}</span>
                    {codeExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {codeExpanded && (
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-[#EAD9E0] bg-white p-4 text-xs leading-relaxed text-[#383034] whitespace-pre-wrap">
                    {config.codeOfConduct.text}
                  </div>
                )}

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#383034]">
                  <input
                    type="checkbox"
                    required
                    checked={codeAccepted}
                    onChange={(e) => setCodeAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#B83268]"
                  />
                  <span>
                    I have read and agree to abide by the WIM Mentorship Code of Conduct (
                    <strong>{config.codeOfConduct.version}</strong>) *
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#383034]">
                  <input
                    type="checkbox"
                    required
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#B83268]"
                  />
                  <span>
                    I consent to Women in Mining (WIM) at Wits storing my application details for
                    programme matching, check-ins, and committee coordination as set out in our{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        openPrivacy();
                      }}
                      className="font-semibold text-[#9E2556] underline underline-offset-2 hover:text-[#7F1D45]"
                    >
                      Privacy Notice ({privacyNotice.version})
                    </button>{' '}
                    *
                  </span>
                </label>

                <div className="pt-2 border-t border-[#EAD9E0] space-y-2">
                  <p className="text-[11px] font-semibold text-[#665B60]">
                    Optional preferences (default off)
                  </p>
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#383034]">
                    <input
                      type="checkbox"
                      checked={programmeEmailsConsent}
                      onChange={(e) => setProgrammeEmailsConsent(e.target.checked)}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <span>
                      Optional: Send me mentorship programme emails, announcements, and session
                      reminders.
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#383034]">
                    <input
                      type="checkbox"
                      checked={anonymisedReportsConsent}
                      onChange={(e) => setAnonymisedReportsConsent(e.target.checked)}
                      className="mt-0.5 accent-[#B83268]"
                    />
                    <span>
                      Optional: Include my non-identifying participation metrics in anonymised
                      programme reports.
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                {onBack && (
                  <button
                    type="button"
                    onClick={handleBackNavigation}
                    className="min-h-[42px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting || duplicateEmailWarning || isCycleArchived}
                  className="min-h-[42px] rounded-xl bg-[#B83268] px-6 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-55 cursor-pointer"
                >
                  {submitting
                    ? 'Submitting application...'
                    : `Submit ${activeTab} application`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <PrivacyFooter
        onOpenPrivacy={openPrivacy}
        noticeVersion={privacyNotice.version}
        className="relative z-10 mt-auto"
      />

      {privacyModalOpen && (
        <PrivacyNoticePage
          notice={privacyNotice}
          mode="modal"
          onClose={() => setPrivacyModalOpen(false)}
        />
      )}

      <FloatingFeedbackWidget currentUser={null} currentPath="/application" />
    </div>
  );
}
