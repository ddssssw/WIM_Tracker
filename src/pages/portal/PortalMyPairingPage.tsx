import {
  BookOpen,
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  HeartHandshake,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { ScopedPortalData } from '../../types/mentorship';
import { formatDisplayDate, getTodayIsoDate } from '../../utils/formatters';
import {
  CheckInCadenceStatus,
  downloadCheckInIcs,
  getCheckInCadenceStatus,
} from '../../utils/mentorship';

interface PortalMyPairingPageProps {
  data: ScopedPortalData;
  onGoToCheckIn: () => void;
  onGoToProfile: () => void;
  onOpenReMatchModal: () => void;
  onOpenSurveyModal: () => void;
  onOpenQuickGuide?: () => void;
}

const CADENCE_BADGE_STYLE: Record<CheckInCadenceStatus, string> = {
  on_time: 'bg-[#EDF7F2] text-[#215E40] border-[#CFE8DA]',
  due_soon: 'bg-amber-50 text-amber-800 border-amber-200',
  overdue: 'bg-[#FDF0F5] text-[#9E2556] border-[#E5B8CB]',
};

export function PortalMyPairingPage({
  data,
  onGoToCheckIn,
  onGoToProfile,
  onOpenReMatchModal,
  onOpenSurveyModal,
  onOpenQuickGuide,
}: PortalMyPairingPageProps) {
  const { person, pairing, partners, checkIns, ownReMatchRequests, ownSurveys, settings } = data;
  const today = getTodayIsoDate();

  if (!person) {
    return (
      <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-6 sm:p-8 text-center space-y-3 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        <HeartHandshake className="mx-auto h-8 w-8 text-[#B83268]" aria-hidden="true" />
        <h1 className="font-display text-lg font-semibold text-[#171315]">
          Mentorship profile pending
        </h1>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-[#665B60]">
          We could not find a mentorship participant record linked to your email yet. Please contact
          the WIM Mentorship Lead if you believe this is an error.
        </p>
      </div>
    );
  }

  if (!pairing) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl border border-[#EFE2E8] bg-white/90 p-6 sm:p-8 space-y-4 shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF0F5] text-[#B83268]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-lg font-semibold text-[#171315]">
                Waiting for your {person.cycle} pairing
              </h1>
              <p className="text-xs leading-relaxed text-[#665B60]">
                You are registered as a <span className="font-semibold capitalize">{person.role}</span>{' '}
                ({person.status}). Once the WIM Mentorship Lead pairs you, your partner&apos;s contact
                details and check-in schedule will appear here.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onGoToProfile}
              className="inline-flex min-h-[42px] items-center rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] cursor-pointer"
            >
              Review my interests &amp; availability
            </button>
            {onOpenQuickGuide && (
              <button
                type="button"
                onClick={onOpenQuickGuide}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FDF0F5] px-4 py-2 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>How check-ins work</span>
              </button>
            )}
          </div>
        </div>

        {ownReMatchRequests.length > 0 && (
          <section className="rounded-2xl border border-[#E5B8CB] bg-[#FFF8FB] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#9E2556]">Your private re-match request</p>
            {ownReMatchRequests.map((req) => (
              <p key={req.id} className="text-xs text-[#473E42]">
                Status: <strong className="text-[#171315]">{req.status}</strong> · Reason:{' '}
                <span className="capitalize">{req.reason}</span> · Submitted{' '}
                {formatDisplayDate(req.createdAt.slice(0, 10))} (visible only to you and the
                Mentorship Lead).
              </p>
            ))}
          </section>
        )}
      </div>
    );
  }

  const cadence = getCheckInCadenceStatus(
    pairing,
    checkIns,
    settings.overdueDaysThreshold,
    today
  );

  const mentorName =
    person.role === 'mentor'
      ? person.fullName
      : partners[0]?.fullName ?? 'Your mentor';
  const menteeNames =
    person.role === 'mentor'
      ? partners.map((p) => p.fullName)
      : [person.fullName];

  const handleDownloadIcs = () => {
    downloadCheckInIcs({
      id: pairing.id,
      nextCheckInDate: cadence.nextCheckInDate,
      mentorName,
      menteeNames,
      cycle: pairing.cycle,
      note: 'Scheduled WIM mentorship check-in.',
    });
  };

  const hasSubmittedSurvey = ownSurveys.some((s) => s.cycle === person.cycle);

  return (
    <div className="space-y-5">
      {/* Pairing Cadence Hero Card */}
      <section className="rounded-3xl border border-[#EFE2E8] bg-white/92 p-5 sm:p-7 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_16px_36px_-18px_rgba(140,45,85,0.12)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#85787E]">
                Cycle {pairing.cycle}
              </span>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  CADENCE_BADGE_STYLE[cadence.status]
                }`}
              >
                {cadence.label}
              </span>
              {pairing.status === 'paused' && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Paused
                </span>
              )}
            </div>
            <h1 className="font-display text-lg sm:text-xl font-semibold text-[#171315]">
              {person.role === 'mentee' ? 'Your mentor pairing' : 'Your mentee pairing'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenQuickGuide && (
              <button
                type="button"
                onClick={onOpenQuickGuide}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#9E2556] transition-colors cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>How check-ins work</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToCheckIn}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(184,50,104,0.4)] hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>Log check-in</span>
            </button>
          </div>
        </div>

        {/* Dates Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#F3E6EC] bg-[#FAF6F8] p-4">
            <p className="text-[11px] font-medium text-[#73666B]">Last check-in</p>
            <p className="mt-1 font-mono text-base font-semibold text-[#171315]">
              {cadence.lastCheckInDate
                ? formatDisplayDate(cadence.lastCheckInDate)
                : 'No check-ins yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#85787E]">
              {cadence.lastCheckInDate
                ? `${cadence.daysSinceLast} day${cadence.daysSinceLast === 1 ? '' : 's'} ago`
                : `Started ${formatDisplayDate(pairing.startDate)}`}
            </p>
          </div>

          <div className="rounded-2xl border border-[#F3E6EC] bg-[#FAF6F8] p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#73666B]">Next check-in due</p>
              <p className="mt-1 font-mono text-base font-semibold text-[#171315]">
                {formatDisplayDate(cadence.nextCheckInDate)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#85787E]">
                Every {settings.overdueDaysThreshold} days
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadIcs}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#B83268] transition-colors shrink-0 cursor-pointer"
              title="Add next check-in reminder to your calendar (.ics)"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>.ics</span>
            </button>
          </div>
        </div>

        {/* Own Re-match Request Status (Strictly scoped to actor's own requests — never partner's) */}
        {ownReMatchRequests.length > 0 && (
          <div className="rounded-2xl border border-[#E5B8CB] bg-[#FFF8FB] p-3.5 text-xs text-[#473E42] space-y-1">
            <p className="font-semibold text-[#9E2556]">
              Your private re-match request ({ownReMatchRequests[0].status})
            </p>
            <p className="text-[11px] text-[#665B60]">
              Reason: <span className="capitalize">{ownReMatchRequests[0].reason}</span> · Logged{' '}
              {formatDisplayDate(ownReMatchRequests[0].createdAt.slice(0, 10))}. Only the WIM
              Mentorship Lead and Chairperson can see this request.
            </p>
          </div>
        )}
      </section>

      {/* Partner Contact Card(s) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            {person.role === 'mentee'
              ? 'Your mentor'
              : `Your mentee${partners.length === 1 ? '' : 's'} (${partners.length})`}
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#73666B]">
            <CalendarCheck className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            <span>Private to your pairing</span>
          </span>
        </div>

        <div className="space-y-3">
          {partners.map((partner) => (
            <div
              key={partner.id}
              className="rounded-2xl border border-[#EFE2E8] bg-white/92 p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#171315]">
                    {partner.fullName}
                  </h3>
                  <p className="text-xs text-[#73666B]">
                    {partner.fieldDiscipline || 'Mining & Engineering'}
                    {partner.yearOfStudy ? ` · ${partner.yearOfStudy}` : ''}
                  </p>
                </div>
                <span className="rounded-md border border-[#EFE2E8] bg-[#FAF6F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#473E42]">
                  {partner.role}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <a
                  href={`mailto:${partner.email}`}
                  className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-xs font-medium text-[#9E2556] hover:border-[#B83268] hover:bg-white transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{partner.email}</span>
                </a>

                {partner.phone ? (
                  <a
                    href={`tel:${partner.phone}`}
                    className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] hover:bg-white transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#85787E] shrink-0" aria-hidden="true" />
                    <span>{partner.phone}</span>
                  </a>
                ) : (
                  <div className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#EFE2E8] bg-[#FAF6F8]/60 px-3.5 py-2 text-xs text-[#85787E]">
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>No phone number shared</span>
                  </div>
                )}
              </div>

              {partner.availability && (
                <p className="text-[11px] text-[#73666B]">
                  Availability: <span className="text-[#383034]">{partner.availability}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Cycle Pulse Survey & Blame-Free Re-match Option */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/90 p-5 space-y-3 shadow-[0_1px_2px_rgba(23,19,21,0.03)]">
          <div className="flex items-start gap-2.5">
            <Star className="mt-0.5 h-4 w-4 text-[#B83268] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Cycle {person.cycle} pulse survey
              </h2>
              <p className="mt-0.5 text-xs text-[#665B60]">
                Rate your mentorship experience (1–5) and optionally share an anonymised quote for
                programme improvement.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSurveyModal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FDF0F5] px-3.5 py-1.5 text-xs font-medium text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hasSubmittedSurvey ? 'Update my survey response' : 'Submit 1-minute survey'}</span>
          </button>
        </div>

        {pairing.status !== 'ended' && (
          <div className="rounded-2xl border border-[#EFE2E8] bg-white/90 p-5 space-y-3 shadow-[0_1px_2px_rgba(23,19,21,0.03)]">
            <div className="flex items-start gap-2.5">
              <RefreshCw className="mt-0.5 h-4 w-4 text-[#85787E] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#171315]">
                  Pairing isn&apos;t working out?
                </h2>
                <p className="mt-0.5 text-xs text-[#665B60]">
                  Schedules or goals can shift. Send a confidential, blame-free request to the
                  Mentorship Lead — your reason is never shared with your partner.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenReMatchModal}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#473E42] hover:border-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Request re-match</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
