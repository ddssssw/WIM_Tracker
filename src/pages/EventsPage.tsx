import React, { useState } from 'react';
import { ArrowRight, Check, Pencil, Plus, X } from 'lucide-react';
import { EventTargetsMap } from '../services/eventTargetRepository';
import { Sponsor } from '../types/sponsor';
import { formatZar } from '../utils/formatters';

interface EventsPageProps {
  sponsors: Sponsor[];
  eventTargets: EventTargetsMap;
  canManageTargets: boolean;
  onSaveEventTarget: (eventName: string, targetAmount: number) => Promise<void>;
  onSelectEvent: (eventName: string) => void;
  onAddSponsor: () => void;
}

export function EventsPage({
  sponsors,
  eventTargets,
  canManageTargets,
  onSaveEventTarget,
  onSelectEvent,
  onAddSponsor,
}: EventsPageProps) {
  const [addingEvent, setAddingEvent] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventTarget, setNewEventTarget] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editingEvent, setEditingEvent] = useState<string | null>(null);
  const [targetInput, setTargetInput] = useState('');
  const [saving, setSaving] = useState(false);

  const eventMap = new Map<
    string,
    {
      name: string;
      totalSponsors: number;
      confirmedCount: number;
      requestedAmount: number;
      confirmedAmount: number;
      paidAmount: number;
    }
  >();

  for (const s of sponsors) {
    const name = s.eventPurpose.trim() || 'General Society Support';
    const existing = eventMap.get(name) ?? {
      name,
      totalSponsors: 0,
      confirmedCount: 0,
      requestedAmount: 0,
      confirmedAmount: 0,
      paidAmount: 0,
    };
    existing.totalSponsors += 1;
    if (s.status === 'Confirmed') {
      existing.confirmedCount += 1;
    }
    existing.requestedAmount += s.amountRequested || 0;
    existing.confirmedAmount += s.amountConfirmed || 0;
    if (s.paymentStage === 'Paid / Received') {
      existing.paidAmount += s.amountConfirmed || 0;
    }
    eventMap.set(name, existing);
  }

  // Include events created directly on the Events page before sponsors are attached
  Object.keys(eventTargets).forEach((eventName) => {
    if (!eventMap.has(eventName)) {
      eventMap.set(eventName, {
        name: eventName,
        totalSponsors: 0,
        confirmedCount: 0,
        requestedAmount: 0,
        confirmedAmount: 0,
        paidAmount: 0,
      });
    }
  });

  const events = Array.from(eventMap.values()).sort(
    (a, b) =>
      (eventTargets[b.name] || b.requestedAmount) -
      (eventTargets[a.name] || a.requestedAmount)
  );

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const cleanName = newEventName.trim();
    if (!cleanName) {
      setCreateError('Enter an event or campaign name.');
      return;
    }
    const targetVal = newEventTarget.trim() ? Number(newEventTarget) : 0;
    if (!Number.isFinite(targetVal) || targetVal < 0) {
      setCreateError('Target budget must be 0 or higher.');
      return;
    }

    setCreating(true);
    try {
      await onSaveEventTarget(cleanName, targetVal);
      setNewEventName('');
      setNewEventTarget('');
      setAddingEvent(false);
    } finally {
      setCreating(false);
    }
  };

  const startEditingTarget = (eventName: string) => {
    const current = eventTargets[eventName] ?? 0;
    setEditingEvent(eventName);
    setTargetInput(current > 0 ? String(current) : '');
  };

  const handleSaveTarget = async (eventName: string) => {
    const val = targetInput.trim() ? Number(targetInput) : 0;
    if (!Number.isFinite(val) || val < 0) return;
    setSaving(true);
    try {
      await onSaveEventTarget(eventName, val);
      setEditingEvent(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Events Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#73666B]">
          {events.length} {events.length === 1 ? 'event' : 'events'} tracked across Wits WIM
        </p>
        {canManageTargets && !addingEvent && (
          <button
            type="button"
            onClick={() => setAddingEvent(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#EAD9E0] bg-white px-3.5 py-2 text-xs font-medium text-[#171315] hover:border-[#B83268] hover:text-[#B83268] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#B83268]" aria-hidden="true" />
            Add event
          </button>
        )}
      </div>

      {/* Inline Add Event Form */}
      {canManageTargets && addingEvent && (
        <form
          onSubmit={handleCreateEvent}
          className="rounded-2xl border border-[#EED8E2] bg-white/92 p-5 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#171315]">
              Create new event or campaign
            </h2>
            <button
              type="button"
              onClick={() => setAddingEvent(false)}
              className="rounded-lg p-1 text-[#85787E] hover:text-[#171315] cursor-pointer"
              aria-label="Cancel add event"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {createError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {createError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label htmlFor="new-event-name" className="mb-1 block text-xs font-medium text-[#473E42]">
                Event name
              </label>
              <input
                id="new-event-name"
                type="text"
                value={newEventName}
                onChange={(e) => setNewEventName(e.target.value)}
                placeholder="e.g. Women's Day Leadership Breakfast"
                className="w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
                autoFocus
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="new-event-target" className="mb-1 block text-xs font-medium text-[#473E42]">
                Target budget (ZAR, optional)
              </label>
              <input
                id="new-event-target"
                type="number"
                min="0"
                step="any"
                value={newEventTarget}
                onChange={(e) => setNewEventTarget(e.target.value)}
                placeholder="e.g. 80000"
                className="w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 font-mono text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddingEvent(false)}
              className="min-h-[38px] rounded-xl border border-[#EAD9E0] bg-white px-4 py-2 text-xs font-medium text-[#383034] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="min-h-[38px] rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 cursor-pointer"
            >
              {creating ? 'Creating...' : 'Create event'}
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6CFD9] bg-white/80 px-6 py-16 text-center">
          <h2 className="font-display text-base font-semibold text-[#171315]">
            No events or initiatives yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#665B60]">
            Create an event above or add a sponsor with an event purpose to track campaign progress.
          </p>
          {canManageTargets && (
            <button
              type="button"
              onClick={() => setAddingEvent(true)}
              className="mt-6 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add event
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {events.map((event) => {
            const target = eventTargets[event.name] ?? 0;
            const denominator = target > 0 ? target : event.requestedAmount;
            const pct =
              denominator > 0
                ? Math.min(100, Math.round((event.confirmedAmount / denominator) * 100))
                : 0;
            const gap = target > 0 ? Math.max(0, target - event.confirmedAmount) : 0;
            const isEditing = editingEvent === event.name;

            return (
              <article
                key={event.name}
                className="flex flex-col justify-between rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-base font-semibold text-[#171315]">
                      {event.name}
                    </h2>
                    <span className="font-mono text-xs text-[#85787E] whitespace-nowrap shrink-0">
                      {event.totalSponsors} {event.totalSponsors === 1 ? 'sponsor' : 'sponsors'}
                    </span>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs text-[#73666B]">
                      <span>
                        {target > 0 ? 'Confirmed vs. event target' : 'Confirmed vs. requested'}
                      </span>
                      <span className="font-mono font-medium tabular-nums text-[#B83268]">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3E6EC]">
                      <div
                        className="h-full rounded-full bg-[#B83268]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] p-2.5">
                      <label htmlFor={`target-${event.name}`} className="sr-only">
                        Target budget for {event.name}
                      </label>
                      <input
                        id={`target-${event.name}`}
                        type="number"
                        min="0"
                        step="any"
                        value={targetInput}
                        onChange={(e) => setTargetInput(e.target.value)}
                        placeholder="Target ZAR (e.g. 150000)"
                        className="flex-1 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171315] focus:border-[#B83268] focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveTarget(event.name)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#B83268] text-white hover:bg-[#9E2556] cursor-pointer"
                        aria-label="Save target"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEvent(null)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD9E0] bg-white text-[#73666B] hover:text-[#171315] cursor-pointer"
                        aria-label="Cancel editing target"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 pt-1 text-xs sm:grid-cols-3">
                      <div>
                        <span className="text-[#85787E]">Confirmed</span>
                        <p className="mt-1 font-mono text-base font-semibold text-[#B83268] tabular-nums">
                          {formatZar(event.confirmedAmount)}
                        </p>
                        {event.paidAmount > 0 && (
                          <p className="mt-0.5 text-[11px] text-[#215E40]">
                            {formatZar(event.paidAmount)} paid
                          </p>
                        )}
                      </div>

                      <div>
                        <span className="text-[#85787E]">Requested</span>
                        <p className="mt-1 font-mono text-base font-medium text-[#171315] tabular-nums">
                          {formatZar(event.requestedAmount)}
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5 text-[#85787E]">
                          <span>{target > 0 ? 'Target goal' : 'Target'}</span>
                          {canManageTargets && (
                            <button
                              type="button"
                              onClick={() => startEditingTarget(event.name)}
                              className="rounded p-0.5 text-[#968B90] hover:text-[#B83268] cursor-pointer"
                              aria-label={`Set target for ${event.name}`}
                              title="Set or edit event target"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {target > 0 ? (
                          <>
                            <p className="mt-1 font-mono text-base font-medium text-[#171315] tabular-nums">
                              {formatZar(target)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#73666B]">
                              {gap === 0 ? 'Goal met' : `${formatZar(gap)} remaining`}
                            </p>
                          </>
                        ) : (
                          <p className="mt-1 text-xs text-[#968B90]">
                            {canManageTargets ? (
                              <button
                                type="button"
                                onClick={() => startEditingTarget(event.name)}
                                className="font-medium text-[#B83268] hover:underline cursor-pointer"
                              >
                                Set target
                              </button>
                            ) : (
                              'Not set'
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#F3E6EC] pt-3.5 text-xs">
                  <span className="text-[#665B60]">
                    {event.confirmedCount} confirmed {event.confirmedCount === 1 ? 'partner' : 'partners'}
                  </span>
                  {event.totalSponsors > 0 && event.name !== 'General Society Support' ? (
                    <button
                      type="button"
                      onClick={() => onSelectEvent(event.name)}
                      className="inline-flex items-center gap-1 font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
                    >
                      <span>View sponsors</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    canManageTargets && (
                      <button
                        type="button"
                        onClick={onAddSponsor}
                        className="inline-flex items-center gap-1 font-medium text-[#B83268] hover:text-[#9E2556] cursor-pointer"
                      >
                        <span>Add sponsor</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
