import React, { useState } from 'react';
import { CalendarRange, FileSpreadsheet, Plus } from 'lucide-react';

interface MentorshipCycleBarProps {
  cycles: string[];
  activeCycle: string;
  archivedCycles?: string[];
  canManage: boolean;
  onSelectCycle: (cycle: string) => void;
  onAddCycle: (cycleName: string) => Promise<void>;
  onOpenPublicFormPreview: () => void;
}

export function MentorshipCycleBar({
  cycles,
  activeCycle,
  archivedCycles = [],
  canManage,
  onSelectCycle,
  onAddCycle,
  onOpenPublicFormPreview,
}: MentorshipCycleBarProps) {
  const [addingCycle, setAddingCycle] = useState(false);
  const [newCycleName, setNewCycleName] = useState('');
  const isArchived = archivedCycles.includes(activeCycle);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCycleName.trim();
    if (!trimmed) return;
    await onAddCycle(trimmed);
    setNewCycleName('');
    setAddingCycle(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE2E8] bg-white/88 px-5 py-3.5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#473E42]">
          <CalendarRange className="h-4 w-4 text-[#B83268]" aria-hidden="true" />
          <label htmlFor="mentorship-cycle-select">Programme cycle</label>
        </div>

        <select
          id="mentorship-cycle-select"
          value={activeCycle}
          onChange={(e) => onSelectCycle(e.target.value)}
          className="min-h-[36px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3 py-1.5 font-mono text-xs font-medium text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
        >
          {cycles.map((cycle) => (
            <option key={cycle} value={cycle}>
              {archivedCycles.includes(cycle) ? `${cycle} (Archived)` : cycle}
            </option>
          ))}
        </select>

        {isArchived && (
          <span className="inline-flex items-center rounded-md border border-[#E5D6DD] bg-[#FAF5F7] px-2.5 py-1 text-[11px] font-semibold text-[#665B60]">
            Archived · Read-only
          </span>
        )}

        {canManage && !addingCycle && (
          <button
            type="button"
            onClick={() => setAddingCycle(true)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-1 text-xs font-medium text-[#665B60] hover:border-[#D9B8C6] hover:text-[#171315] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New cycle</span>
          </button>
        )}

        {canManage && addingCycle && (
          <form onSubmit={handleAdd} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newCycleName}
              onChange={(e) => setNewCycleName(e.target.value)}
              placeholder="e.g. 2027/28"
              className="w-28 min-h-[34px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-2.5 py-1 font-mono text-xs text-[#171315] focus:border-[#B83268] focus:bg-white focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="min-h-[34px] rounded-xl bg-[#B83268] px-3 py-1 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setAddingCycle(false);
                setNewCycleName('');
              }}
              className="min-h-[34px] rounded-xl border border-[#EAD9E0] bg-white px-2.5 py-1 text-xs text-[#665B60] hover:text-[#171315] cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenPublicFormPreview}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#383034] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
        <span>Public sign-up preview</span>
      </button>
    </div>
  );
}
