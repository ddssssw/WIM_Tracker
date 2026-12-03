import { Download, FileBarChart2, FileDown, Search, Upload } from 'lucide-react';
import { PersonalInfoBanner } from '../components/privacy/PersonalInfoBanner';
import { SortDirection, SortField, SponsorTable } from '../components/SponsorTable';
import { SPONSOR_STATUSES, Sponsor, SponsorStatus } from '../types/sponsor';
import { RolePermissions } from '../utils/permissions';

interface SponsorsPageProps {
  sponsors: Sponsor[];
  filteredSponsors: Sponsor[];
  distinctEvents: string[];
  distinctOwners: string[];
  permissions: RolePermissions;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: SponsorStatus | 'All';
  onStatusFilterChange: (status: SponsorStatus | 'All') => void;
  eventFilter: string;
  onEventFilterChange: (eventName: string) => void;
  ownerFilter: string;
  onOwnerFilterChange: (owner: string) => void;
  onClearFilters: () => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onOpenContactLog: (sponsor: Sponsor) => void;
  onEditSponsor: (sponsor: Sponsor) => void;
  onDeleteSponsor: (sponsor: Sponsor) => void;
  onAddSponsor: () => void;
  onOpenCsvImport: () => void;
  onExportCsv: () => void;
  onDownloadTemplate: () => void;
  onOpenBulkReports?: () => void;
  revealedSponsorIds?: Set<string>;
  onRevealSponsorContact?: (sponsor: Sponsor) => void;
}

export function SponsorsPage({
  sponsors,
  filteredSponsors,
  distinctEvents,
  distinctOwners,
  permissions,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  eventFilter,
  onEventFilterChange,
  ownerFilter,
  onOwnerFilterChange,
  onClearFilters,
  sortField,
  sortDirection,
  onSort,
  onOpenContactLog,
  onEditSponsor,
  onDeleteSponsor,
  onAddSponsor,
  onOpenCsvImport,
  onExportCsv,
  onDownloadTemplate,
  onOpenBulkReports,
  revealedSponsorIds,
  onRevealSponsorContact,
}: SponsorsPageProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'All' ||
    eventFilter !== 'All' ||
    ownerFilter !== 'All';

  const controlClass =
    'w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs sm:text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div className="space-y-5">
      <PersonalInfoBanner />

      {/* Clean Filter & CSV Toolbar */}
      <section
        aria-label="Search, filters, and CSV tools"
        className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-4 sm:p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-3.5"
      >
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968B90]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search company, contact, notes..."
                aria-label="Search sponsors"
                className={`${controlClass} pl-8.5`}
              />
            </div>

            <div>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  onStatusFilterChange(e.target.value as SponsorStatus | 'All')
                }
                className={controlClass}
              >
                <option value="All">All statuses</option>
                {SPONSOR_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                aria-label="Filter by event or purpose"
                value={eventFilter}
                onChange={(e) => onEventFilterChange(e.target.value)}
                className={controlClass}
              >
                <option value="All">All events</option>
                {distinctEvents.map((eventName) => (
                  <option key={eventName} value={eventName}>
                    {eventName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                aria-label="Filter by committee owner"
                value={ownerFilter}
                onChange={(e) => onOwnerFilterChange(e.target.value)}
                className={controlClass}
              >
                <option value="All">All owners</option>
                <option value="__mine__">My sponsors</option>
                <option value="__unassigned__">Unassigned</option>
                {distinctOwners.map((owner) => (
                  <option key={owner} value={owner}>
                    {owner}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {permissions.canImportCsv && (
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                <span>Import CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#383034] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            {permissions.canManageSponsorReports && onOpenBulkReports && (
              <button
                type="button"
                onClick={onOpenBulkReports}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3 py-2 text-xs font-medium text-[#9E2556] hover:border-[#B83268] hover:bg-[#FDF5F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileBarChart2 className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
                <span>Bulk reports (ZIP)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#73666B] hover:bg-[#FAF6F8] hover:text-[#171315] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Template</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E6EC] pt-3 text-xs text-[#73666B]">
          <span>
            Showing {filteredSponsors.length} of {sponsors.length}{' '}
            {sponsors.length === 1 ? 'sponsor' : 'sponsors'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      <SponsorTable
        sponsors={filteredSponsors}
        totalSponsorsCount={sponsors.length}
        permissions={permissions}
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={onSort}
        onOpenContactLog={onOpenContactLog}
        onEditSponsor={onEditSponsor}
        onDeleteSponsor={onDeleteSponsor}
        onAddFirstSponsor={onAddSponsor}
        onClearFilters={onClearFilters}
        revealedSponsorIds={revealedSponsorIds}
        onRevealSponsorContact={onRevealSponsorContact}
      />
    </div>
  );
}
