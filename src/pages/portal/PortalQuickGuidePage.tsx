import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { MentorshipCodeOfConduct } from '../../types/mentorship';
import { downloadQuickGuidePdf } from '../../utils/reportExport';

interface PortalQuickGuidePageProps {
  codeOfConduct: MentorshipCodeOfConduct;
  onGoToPairing: () => void;
  onGoToCheckIn: () => void;
  onOpenPrivacyNotice: () => void;
}

export function PortalQuickGuidePage({
  codeOfConduct,
  onGoToPairing,
  onGoToCheckIn,
  onOpenPrivacyNotice,
}: PortalQuickGuidePageProps) {
  const [cocExpanded, setCocExpanded] = useState(false);

  const steps = [
    {
      num: '1',
      title: 'Meet or connect',
      body: 'Catch up on campus, by phone, or on WhatsApp — even 15–20 minutes counts.',
    },
    {
      num: '2',
      title: 'Open "Check in"',
      body: 'Sign in and tap Check in from the top or bottom navigation bar.',
    },
    {
      num: '3',
      title: 'Rate & add a short note',
      body: 'Pick the date, channel, a 1–5 rating, and a quick summary of what you discussed.',
    },
    {
      num: '4',
      title: 'Set your next date',
      body: 'Pick your next check-in date (usually every 30 days) and download the .ics reminder.',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="rounded-3xl border border-[#EFE2E8] bg-white/92 p-5 sm:p-7 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_16px_36px_-18px_rgba(140,45,85,0.12)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF0F5] text-[#B83268]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-semibold text-[#171315]">
                How to check in — Quick Guide
              </h1>
              <p className="mt-0.5 text-xs text-[#665B60]">
                Everything mentors and mentees need for smooth, safe check-ins in one page.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadQuickGuidePdf()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onGoToCheckIn}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log a check-in</span>
            </button>
          </div>
        </div>

        {/* 4 Steps */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl border border-[#F3E6EC] bg-[#FAF6F8] p-4 flex items-start gap-3"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#B83268] font-mono text-xs font-bold text-white">
                {step.num}
              </span>
              <div className="space-y-0.5">
                <h2 className="text-xs font-semibold text-[#171315]">{step.title}</h2>
                <p className="text-[11px] leading-relaxed text-[#665B60]">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guidance Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
            <CalendarClock className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <span>Missed a session?</span>
          </div>
          <p className="text-xs leading-relaxed text-[#665B60]">
            Give fair notice before cancelling where possible. During busy test weeks or site shifts,
            propose a quick 15-minute WhatsApp voice note or call and update your next check-in date.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span>Using &ldquo;I need help&rdquo;</span>
          </div>
          <p className="text-xs leading-relaxed text-amber-900">
            Toggle <strong>&ldquo;I need help from the committee&rdquo;</strong> on any check-in if
            you haven&apos;t heard back after two attempts, need urgent bursary/academic support, or
            have a boundary concern.
          </p>
        </div>

        <div className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
            <RefreshCw className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <span>Requesting a re-match</span>
          </div>
          <p className="text-xs leading-relaxed text-[#665B60]">
            If schedules or goals don&apos;t align, tap <strong>Request re-match</strong> on{' '}
            <em>My Pairing</em>. Your reason goes strictly to the Mentorship Lead &amp; Chairperson —
            never shown to your partner.
          </p>
        </div>
      </section>

      {/* Expandable Code of Conduct + Privacy & Continue */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171315]">
            <ShieldCheck className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
            <span>Mentorship Code of Conduct ({codeOfConduct.version})</span>
          </div>

          <button
            type="button"
            onClick={() => setCocExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1 text-[11px] font-medium text-[#9E2556] hover:border-[#B83268] cursor-pointer"
          >
            <span>{cocExpanded ? 'Hide Code of Conduct' : 'Read full Code of Conduct'}</span>
            {cocExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {cocExpanded && (
          <div className="max-h-60 overflow-y-auto rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] p-4 text-xs leading-relaxed text-[#383034] whitespace-pre-wrap">
            {codeOfConduct.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E6EC] pt-3">
          <button
            type="button"
            onClick={onOpenPrivacyNotice}
            className="text-xs font-semibold text-[#9E2556] underline underline-offset-2 hover:text-[#7F1D45] cursor-pointer"
          >
            Read WIM POPIA Privacy Notice
          </button>

          <button
            type="button"
            onClick={onGoToPairing}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FDF0F5] px-4 py-1.5 text-xs font-semibold text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
          >
            <span>Go to My Pairing</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
