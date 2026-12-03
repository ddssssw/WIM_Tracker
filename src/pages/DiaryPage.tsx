import React, { useMemo, useState } from 'react';
import { Check, Eye, Lock, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import {
  DIARY_CATEGORIES,
  DiaryCategory,
  DiaryEntry,
  DiaryEntryInput,
} from '../types/diary';
import { AuthUser } from '../types/auth';
import { formatDisplayDate, getTodayIsoDate } from '../utils/formatters';

interface DiaryPageProps {
  entries: DiaryEntry[];
  currentUser: AuthUser;
  canManageDiary: boolean;
  onCreateEntry: (input: DiaryEntryInput) => Promise<void>;
  onUpdateEntry: (id: string, updates: Partial<DiaryEntryInput>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

type DiaryFilter = 'all' | 'pinned' | 'todos' | 'private' | 'shared';

export function DiaryPage({
  entries,
  currentUser,
  canManageDiary,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
}: DiaryPageProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [category, setCategory] = useState<DiaryCategory>('Daily note');
  const [pinned, setPinned] = useState(false);
  const [sharedWithTeam, setSharedWithTeam] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState<DiaryFilter>('all');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState<DiaryCategory>('Daily note');
  const [editShared, setEditShared] = useState(false);

  // Team viewers only see entries explicitly shared by the Chairperson
  const visibleEntries = useMemo(() => {
    const base = canManageDiary ? entries : entries.filter((e) => e.sharedWithTeam);
    return base.filter((entry) => {
      if (filter === 'pinned') return entry.pinned;
      if (filter === 'todos') return entry.category === 'To-do';
      if (filter === 'private') return !entry.sharedWithTeam;
      if (filter === 'shared') return entry.sharedWithTeam;
      return true;
    });
  }, [entries, canManageDiary, filter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) {
      setError('Write a headline or note for your diary entry.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreateEntry({
        date: date || getTodayIsoDate(),
        title: title.trim() || category,
        content: content.trim(),
        category,
        pinned,
        completed: false,
        sharedWithTeam,
        authorUid: currentUser.uid,
        authorName: currentUser.displayName,
      });
      setTitle('');
      setContent('');
      setPinned(false);
      setSharedWithTeam(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save diary note.');
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (entry: DiaryEntry) => {
    setEditingId(entry.id);
    setEditTitle(entry.title);
    setEditContent(entry.content);
    setEditDate(entry.date);
    setEditCategory(entry.category);
    setEditShared(entry.sharedWithTeam);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editTitle.trim() && !editContent.trim()) return;
    await onUpdateEntry(id, {
      title: editTitle.trim() || editCategory,
      content: editContent.trim(),
      date: editDate,
      category: editCategory,
      sharedWithTeam: editShared,
    });
    setEditingId(null);
  };

  const inputClass =
    'w-full min-h-[40px] rounded-xl border border-[#EAD9E0] bg-[#FAF6F8] px-3.5 py-2 text-sm text-[#171315] placeholder-[#968B90] focus:border-[#B83268] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#B83268]/10';

  return (
    <div className="max-w-4xl space-y-6">
      {/* Chairperson Office Diary Composer */}
      {canManageDiary ? (
        <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 p-6 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)] space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171315]">
                Chairperson&apos;s office diary
              </h2>
              <p className="mt-0.5 text-xs text-[#73666B]">
                Private daily workspace for outreach priorities, meeting memos, and strategy. Share
                individual notes with your team only when you want to.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label htmlFor="diary-title" className="sr-only">
                  Headline
                </label>
                <input
                  id="diary-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Headline or priority (e.g. Call Anglo CSI desk)"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="diary-category" className="sr-only">
                  Category
                </label>
                <select
                  id="diary-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DiaryCategory)}
                  className={inputClass}
                >
                  {DIARY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="diary-date" className="sr-only">
                  Date
                </label>
                <input
                  id="diary-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="diary-content" className="sr-only">
                Diary note
              </label>
              <textarea
                id="diary-content"
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write notes from a call, office to-do, or next sponsorship step..."
                className={inputClass}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#473E42]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[#B83268]"
                  />
                  <span>Pin to overview</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sharedWithTeam}
                    onChange={(e) => setSharedWithTeam(e.target.checked)}
                    className="accent-[#B83268]"
                  />
                  <span>Visible to team</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B83268] px-4 py-2 text-xs font-medium text-white shadow-[0_6px_16px_-6px_rgba(184,50,104,0.45)] hover:bg-[#9E2556] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Add diary note'}</span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#EFE2E8] bg-white/88 px-6 py-4 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03)]">
          <h2 className="font-display text-sm font-semibold text-[#171315]">
            Shared updates from Chairperson
          </h2>
          <p className="mt-0.5 text-xs text-[#73666B]">
            Updates shared with the WIM committee. Private Chairperson office notes remain hidden.
          </p>
        </section>
      )}

      {/* Filter Bar (Chairperson only; team only sees shared notes) */}
      {canManageDiary && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F3EAEE] p-1 w-fit">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pinned', label: 'Pinned' },
              { id: 'todos', label: 'To-dos' },
              { id: 'private', label: 'Private' },
              { id: 'shared', label: 'Shared' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-[#171315] shadow-xs'
                  : 'text-[#665B60] hover:text-[#171315]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Diary Entries Timeline */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE2E8] bg-white/88 backdrop-blur-xl shadow-[0_1px_2px_rgba(23,19,21,0.03),0_12px_32px_-16px_rgba(140,45,85,0.08)]">
        {visibleEntries.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#73666B]">
            {canManageDiary
              ? 'No diary entries match this filter yet.'
              : 'No committee updates have been shared yet.'}
          </div>
        ) : (
          <ul className="divide-y divide-[#F5EAF0]">
            {visibleEntries.map((entry) => {
              const isEditing = editingId === entry.id;
              return (
                <li key={entry.id} className="px-6 py-4 transition-colors hover:bg-[#FDF8FA]">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="sm:col-span-6 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-sm text-[#171315]"
                        />
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as DiaryCategory)}
                          className="sm:col-span-3 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 text-xs text-[#171315]"
                        >
                          {DIARY_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="sm:col-span-3 rounded-lg border border-[#EAD9E0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#171315]"
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg border border-[#EAD9E0] bg-white px-3 py-2 text-sm text-[#171315]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs text-[#473E42] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editShared}
                            onChange={(e) => setEditShared(e.target.checked)}
                            className="accent-[#B83268]"
                          />
                          <span>Visible to team</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#EAD9E0] bg-white px-3 py-1.5 text-xs text-[#473E42] cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(entry.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#B83268] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9E2556] cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {entry.category === 'To-do' && canManageDiary && (
                          <input
                            type="checkbox"
                            checked={entry.completed}
                            onChange={() =>
                              void onUpdateEntry(entry.id, { completed: !entry.completed })
                            }
                            aria-label={`Mark "${entry.title}" complete`}
                            className="mt-1 h-4 w-4 accent-[#B83268] cursor-pointer shrink-0"
                          />
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                            <span className="font-mono font-medium text-[#B83268]">
                              {formatDisplayDate(entry.date)}
                            </span>
                            <span className="rounded bg-[#FAF6F8] px-1.5 py-0.5 text-[#665B60]">
                              {entry.category}
                            </span>
                            {entry.pinned && (
                              <span className="font-medium text-[#9E2556]">Pinned</span>
                            )}
                            {canManageDiary && (
                              <span className="inline-flex items-center gap-1 text-[#85787E]">
                                {entry.sharedWithTeam ? (
                                  <>
                                    <Eye className="h-3 w-3" aria-hidden="true" />
                                    Shared
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    Private
                                  </>
                                )}
                              </span>
                            )}
                          </div>

                          <h3
                            className={`font-display text-sm font-semibold ${
                              entry.completed
                                ? 'line-through text-[#968B90]'
                                : 'text-[#171315]'
                            }`}
                          >
                            {entry.title}
                          </h3>

                          {entry.content && (
                            <p
                              className={`text-xs leading-relaxed whitespace-pre-line ${
                                entry.completed ? 'text-[#968B90]' : 'text-[#473E42]'
                              }`}
                            >
                              {entry.content}
                            </p>
                          )}
                        </div>
                      </div>

                      {canManageDiary && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateEntry(entry.id, { pinned: !entry.pinned })
                            }
                            className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                              entry.pinned
                                ? 'text-[#B83268] bg-[#FDF0F5]'
                                : 'text-[#968B90] hover:bg-[#FAF0F4] hover:text-[#171315]'
                            }`}
                            aria-label={entry.pinned ? 'Unpin note' : 'Pin note to overview'}
                            title={entry.pinned ? 'Unpin' : 'Pin to overview'}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditing(entry)}
                            className="rounded-lg p-1.5 text-[#968B90] hover:bg-[#FAF0F4] hover:text-[#171315] transition-colors cursor-pointer"
                            aria-label="Edit diary note"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteEntry(entry.id)}
                            className="rounded-lg p-1.5 text-[#968B90] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                            aria-label="Delete diary note"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
