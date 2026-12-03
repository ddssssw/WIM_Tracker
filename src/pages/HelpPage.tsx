import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  HelpCircle,
  ListChecks,
  Pencil,
  Search,
} from 'lucide-react';
import { helpService } from '../services/helpService';
import { AuthUser, COMMITTEE_ROLES, CommitteeRole } from '../types/auth';
import { MentorshipSettings } from '../types/mentorship';
import { formatDisplayDate } from '../utils/formatters';
import { downloadHandoverPackPdf, downloadQuickGuidePdf } from '../utils/reportExport';

interface HelpPageProps {
  currentUser: AuthUser;
  mentorshipSettings: MentorshipSettings;
  isChairperson: boolean;
  onOpenChecklist: () => void;
  onOpenSettingsHelpEditor?: () => void;
}

export function HelpPage({
  currentUser,
  mentorshipSettings,
  isChairperson,
  onOpenChecklist,
  onOpenSettingsHelpEditor,
}: HelpPageProps) {
  const [selectedCycle, setSelectedCycle] = useState(mentorshipSettings.activeCycle);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<CommitteeRole | 'All'>('All');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['getting-started', 'running-mentorship'])
  );

  const cycleHelp = helpService.getHelpForCycle(selectedCycle);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cycleHelp.sections.filter((sec) => {
      if (roleFilter !== 'All' && !sec.roles.includes(roleFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        sec.title.toLowerCase().includes(q) ||
        sec.summary.toLowerCase().includes(q) ||
        sec.body.toLowerCase().includes(q)
      );
    });
  }, [cycleHelp.sections, roleFilter, searchQuery]);

  const toggleSection = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <section className="rounded-2xl border border-[#EFE2E8] bg-white/90 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF0F5] text-[#B83268]">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#171315]">
                Committee Help &amp; Handover Guide ({selectedCycle})
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Searchable handbook, POPIA rules, onboarding checklist, and downloadable executive handover pack.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select help guide cycle"
              value={selectedCycle}
              onChange={(e) => setSelectedCycle(e.target.value)}
              className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 text-xs font-medium text-[#171315]"
            >
              {mentorshipSettings.cycles.map((c) => (
                <option key={c} value={c}>
                  Cycle {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenChecklist}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              <ListChecks className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>Onboarding checklist</span>
            </button>

            <button
              type="button"
              onClick={() => downloadQuickGuidePdf()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>Participant quick guide (PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => downloadHandoverPackPdf(cycleHelp, mentorshipSettings)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-1.5 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download handover pack (PDF)</span>
            </button>

            {isChairperson && onOpenSettingsHelpEditor && (
              <button
                type="button"
                onClick={onOpenSettingsHelpEditor}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5B8CB] bg-[#FDF0F5] px-3.5 py-1.5 text-xs font-semibold text-[#9E2556] hover:bg-[#F9DCE8] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit in Settings</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Role Filter */}
        <div className="flex flex-col gap-3 border-t border-[#F3E6EC] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968B90]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search help sections (e.g. MOU, re-match, POPIA, handover)..."
              className="w-full min-h-[38px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] pl-9 pr-3.5 py-1.5 text-xs text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...COMMITTEE_ROLES] as const).map((r) => {
              const active = roleFilter === r;
              const isOwn = currentUser.role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#B83268] bg-[#FDF0F5] text-[#9E2556]'
                      : isOwn
                        ? 'border-[#D9B8C6] bg-white text-[#171315]'
                        : 'border-[#EFE2E8] bg-white text-[#665B60] hover:border-[#D9B8C6]'
                  }`}
                >
                  {r === 'All' ? 'All roles' : r}
                  {isOwn ? ' (you)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Cycle Handover Notes */}
      {cycleHelp.handoverNotes.trim() && (
        <section className="rounded-2xl border border-[#E5B8CB] bg-[#FFF8FB] p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#9E2556]">
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Cycle {selectedCycle} Executive Handover Notes</span>
            </div>
            <span className="text-[11px] text-[#73666B]">
              Updated {formatDisplayDate(cycleHelp.updatedAt.slice(0, 10))} by {cycleHelp.updatedBy}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#383034] whitespace-pre-line">
            {cycleHelp.handoverNotes}
          </p>
        </section>
      )}

      {/* 7 Help Sections */}
      {filteredSections.length === 0 ? (
        <div className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-8 text-center text-xs text-[#73666B]">
          No help sections match &ldquo;{searchQuery}&rdquo; for the selected role filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSections.map((section) => {
            const isOpen = expandedIds.has(section.id) || searchQuery.trim().length > 0;
            return (
              <article
                key={section.id}
                className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/90 shadow-[0_1px_2px_rgba(23,19,21,0.03)]"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  className="flex w-full items-start justify-between gap-4 px-6 py-4 text-left hover:bg-[#FDF8FA] transition-colors cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-semibold text-[#171315]">
                        {section.title}
                      </h3>
                      <div className="flex flex-wrap gap-1">
                        {section.roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-md border border-[#EFE2E8] bg-[#FAF6F8] px-1.5 py-0.5 text-[10px] font-medium text-[#665B60]"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-[#665B60]">{section.summary}</p>
                  </div>

                  <span className="mt-1 shrink-0 text-[#85787E]">
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-[#F3E6EC] bg-[#FAF6F8]/45 px-6 py-4 text-xs leading-relaxed text-[#383034] whitespace-pre-line">
                    {section.body}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
