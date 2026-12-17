"use client";

import React, { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Download,
  Edit3,
  FolderPlus,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  EASY_ARCHIVE_THRESHOLD,
  type ArchivedFlashcard,
  type Flashcard,
  type Subject,
} from "@/types/flashcard";

const SUBJECT_COLORS = [
  "#10b981",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#ef4444",
];

interface ManageStudioProps {
  subjects: Subject[];
  cards: Flashcard[];
  archivedCards: ArchivedFlashcard[];
  filePath: string;
  backupFilePath: string;
  onCreateSubject: (name: string, color: string) => Promise<Subject | null>;
  onRenameSubject: (id: string, name: string) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onCreateCard: (
    subjectId: string,
    front: string,
    back: string
  ) => Promise<void>;
  onUpdateCard: (
    id: string,
    data: {
      subjectId?: string;
      front?: string;
      back?: string;
      resetProgress?: boolean;
    }
  ) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onRestoreArchivedCard: (id: string) => Promise<void>;
  onDeleteArchivedCard: (id: string) => Promise<void>;
}

export default function ManageStudio({
  subjects,
  cards,
  archivedCards,
  filePath,
  backupFilePath,
  onCreateSubject,
  onRenameSubject,
  onDeleteSubject,
  onCreateCard,
  onUpdateCard,
  onDeleteCard,
  onRestoreArchivedCard,
  onDeleteArchivedCard,
}: ManageStudioProps) {
  // Subject form state
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0]);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState("");

  // Card form state (Create + Edit)
  const [formSubjectId, setFormSubjectId] = useState<string>(
    subjects[0]?.id ?? ""
  );
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [savingCard, setSavingCard] = useState(false);

  // Filter, Search & List Mode
  const [listView, setListView] = useState<"active" | "backup">("active");
  const [filterSubjectId, setFilterSubjectId] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Keep formSubjectId valid when subjects change
  const effectiveSubjectId =
    subjects.some((s) => s.id === formSubjectId)
      ? formSubjectId
      : subjects[0]?.id ?? "";

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const cardCountBySubject = useMemo(() => {
    const counts = new Map<string, number>();
    cards.forEach((c) => {
      counts.set(c.subjectId, (counts.get(c.subjectId) ?? 0) + 1);
    });
    return counts;
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (filterSubjectId !== "all" && c.subjectId !== filterSubjectId) {
        return false;
      }
      if (!q) return true;
      return (
        c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q)
      );
    });
  }, [cards, filterSubjectId, search]);

  const filteredArchivedCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return archivedCards.filter((c) => {
      if (filterSubjectId !== "all" && c.subjectId !== filterSubjectId) {
        return false;
      }
      if (!q) return true;
      return (
        c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q)
      );
    });
  }, [archivedCards, filterSubjectId, search]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const created = await onCreateSubject(trimmed, newSubjectColor);
    if (created) {
      setNewSubjectName("");
      setFormSubjectId(created.id);
    }
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSubjectId || !front.trim() || !back.trim() || savingCard) {
      return;
    }
    setSavingCard(true);
    if (editingCardId) {
      await onUpdateCard(editingCardId, {
        subjectId: effectiveSubjectId,
        front: front.trim(),
        back: back.trim(),
      });
      setEditingCardId(null);
    } else {
      await onCreateCard(effectiveSubjectId, front.trim(), back.trim());
    }
    setFront("");
    setBack("");
    setSavingCard(false);
  };

  const startEditCard = (card: Flashcard) => {
    setEditingCardId(card.id);
    setFormSubjectId(card.subjectId);
    setFront(card.front);
    setBack(card.back);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const downloadJson = (filename: string, data: unknown) => {
    const payload = JSON.stringify(data, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: SUBJECTS MANAGER + ADD/EDIT CARD */}
      <div className="lg:col-span-5 space-y-6">
        {/* Subjects CRUD */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-emerald-400" />
              Subjects ({subjects.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                downloadJson("flashcards-export.json", {
                  subjects,
                  cards,
                  archivedCards,
                })
              }
              className="text-xs text-zinc-400 hover:text-emerald-400 inline-flex items-center gap-1 transition-colors"
              title="Download full JSON export"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>

          <form onSubmit={handleAddSubject} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="New subject (e.g. DSA, Biology, Hindi)..."
                className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-500">Color:</span>
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewSubjectColor(c)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    newSubjectColor === c
                      ? "scale-125 ring-2 ring-white/80"
                      : "opacity-70 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </form>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {subjects.map((subj) => {
              const count = cardCountBySubject.get(subj.id) ?? 0;
              const isEditing = editingSubjectId === subj.id;
              return (
                <div
                  key={subj.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950/70 border border-zinc-800/80 px-3 py-2"
                >
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={editingSubjectName}
                        onChange={(e) => setEditingSubjectName(e.target.value)}
                        className="flex-1 rounded-lg bg-zinc-900 border border-emerald-500/50 px-2.5 py-1 text-xs text-zinc-100 focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (editingSubjectName.trim()) {
                            await onRenameSubject(
                              subj.id,
                              editingSubjectName.trim()
                            );
                          }
                          setEditingSubjectId(null);
                        }}
                        className="p-1 text-emerald-400 hover:text-emerald-300"
                        aria-label="Save subject name"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSubjectId(null)}
                        className="p-1 text-zinc-400 hover:text-zinc-200"
                        aria-label="Cancel rename"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterSubjectId(subj.id);
                          setFormSubjectId(subj.id);
                        }}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subj.color }}
                        />
                        <span className="text-sm text-zinc-200 truncate">
                          {subj.name}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          ({count})
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubjectId(subj.id);
                            setEditingSubjectName(subj.name);
                          }}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                          title="Rename subject"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              count === 0 ||
                              window.confirm(
                                `Delete "${subj.name}" and its ${count} card(s)?`
                              )
                            ) {
                              onDeleteSubject(subj.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                          title="Delete subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Add / Edit Flashcard Form */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              {editingCardId ? "Edit Flashcard" : "Add New Flashcard"}
            </h2>
            {editingCardId && (
              <button
                type="button"
                onClick={() => {
                  setEditingCardId(null);
                  setFront("");
                  setBack("");
                }}
                className="text-xs text-zinc-400 hover:text-zinc-200"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSaveCard} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Subject
              </label>
              <select
                value={effectiveSubjectId}
                onChange={(e) => setFormSubjectId(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
              >
                {subjects.length === 0 ? (
                  <option value="">Create a subject first</option>
                ) : (
                  subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Front (Question)
              </label>
              <textarea
                rows={3}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="Write the question or prompt..."
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60 resize-y"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Back (Answer)
              </label>
              <textarea
                rows={4}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    handleSaveCard(e);
                  }
                }}
                placeholder="Write the answer or explanation... (Ctrl+Enter to save)"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60 resize-y"
                required
              />
            </div>

            <button
              type="submit"
              disabled={!effectiveSubjectId || savingCard}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {savingCard
                ? "Saving..."
                : editingCardId
                  ? "Update Flashcard"
                  : "Save Flashcard to Local JSON"}
            </button>
          </form>

          <div className="space-y-1 text-[11px] text-zinc-500 break-all">
            {filePath && (
              <p>
                Main JSON: <span className="font-mono text-zinc-400">{filePath}</span>
              </p>
            )}
            {backupFilePath && (
              <p>
                Backup JSON (50x Easy):{" "}
                <span className="font-mono text-zinc-400">{backupFilePath}</span>
              </p>
            )}
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: ACTIVE CARDS & 50x EASY BACKUP JSON */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1">
              <button
                type="button"
                onClick={() => setListView("active")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  listView === "active"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Active Deck ({cards.length})
              </button>
              <button
                type="button"
                onClick={() => setListView("backup")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  listView === "backup"
                    ? "bg-sky-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Backup JSON ({archivedCards.length})</span>
              </button>
            </div>

            {listView === "backup" && archivedCards.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  downloadJson("flashcards-backup.json", {
                    threshold: EASY_ARCHIVE_THRESHOLD,
                    archivedCards,
                  })
                }
                className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Backup JSON</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions or answers..."
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/60"
            >
              <option value="all">
                All Subjects (
                {listView === "active" ? cards.length : archivedCards.length})
              </option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({cardCountBySubject.get(s.id) ?? 0})
                </option>
              ))}
            </select>
          </div>
        </div>

        {listView === "active" ? (
          filteredCards.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
              No active flashcards match your filter. Add a card on the left!
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400 bg-zinc-950/50">
                <span>
                  Showing <strong className="text-zinc-200">{filteredCards.length}</strong>{" "}
                  of {cards.length} active flashcards
                </span>
                <span className="text-[11px] text-zinc-500">
                  Moves to backup JSON automatically at {EASY_ARCHIVE_THRESHOLD} Easy clicks
                </span>
              </div>

              <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-zinc-950 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-10">#</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        Subject
                      </th>
                      <th className="py-2.5 px-3 font-semibold min-w-[160px]">
                        Front
                      </th>
                      <th className="py-2.5 px-3 font-semibold min-w-[160px]">
                        Back
                      </th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        Progress
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70 text-sm">
                    {filteredCards.map((card, idx) => {
                      const subj = subjectMap.get(card.subjectId);
                      const isDue = new Date(card.dueAt).getTime() <= Date.now();
                      const easyCount = card.easyCount ?? 0;
                      return (
                        <tr
                          key={card.id}
                          className="hover:bg-zinc-800/40 transition-colors align-top"
                        >
                          <td className="py-2.5 px-3 text-xs font-mono text-zinc-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {subj ? (
                              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: subj.color }}
                                />
                                <span className="max-w-[110px] truncate">
                                  {subj.name}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-zinc-500">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-100 whitespace-pre-wrap break-words max-w-[240px]">
                            {card.front}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300 whitespace-pre-wrap break-words max-w-[260px]">
                            {card.back}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[11px] px-2 py-0.5 rounded-md ${
                                  isDue
                                    ? "bg-sky-500/10 text-sky-300"
                                    : "bg-zinc-800 text-zinc-400"
                                }`}
                              >
                                {isDue ? "Remaining" : "Done today"}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
                                {easyCount}/{EASY_ARCHIVE_THRESHOLD}
                              </span>
                              {card.lastRating && (
                                <span
                                  className={`text-[11px] px-2 py-0.5 rounded-md capitalize border ${
                                    card.lastRating === "hard"
                                      ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                                      : card.lastRating === "medium"
                                        ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                  }`}
                                >
                                  {card.lastRating}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => startEditCard(card)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                                title="Edit card"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateCard(card.id, { resetProgress: true })
                                }
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 transition-colors"
                                title="Reset progress (Easy count -> 0 and make available today)"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCard(card.id)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                                title="Delete card"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : filteredArchivedCards.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400 space-y-2">
            <Archive className="w-6 h-6 text-sky-400 mx-auto" />
            <p>
              No backed-up flashcards yet. Cards appear here automatically once you
              click Easy {EASY_ARCHIVE_THRESHOLD} times on them.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400 bg-zinc-950/50">
              <span>
                Backed up <strong className="text-sky-300">{filteredArchivedCards.length}</strong>{" "}
                mastered cards (stored in flashcards-backup.json)
              </span>
              <span className="text-[11px] text-zinc-500">
                Removed from active flashcards.json
              </span>
            </div>

            <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-zinc-950 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold w-10">#</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      Subject
                    </th>
                    <th className="py-2.5 px-3 font-semibold min-w-[160px]">
                      Front
                    </th>
                    <th className="py-2.5 px-3 font-semibold min-w-[160px]">
                      Back
                    </th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      Mastery
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70 text-sm">
                  {filteredArchivedCards.map((card, idx) => {
                    const subj = subjectMap.get(card.subjectId);
                    const subjName = subj?.name ?? card.subjectName;
                    const subjColor = subj?.color ?? card.subjectColor ?? "#10b981";
                    return (
                      <tr
                        key={card.id}
                        className="hover:bg-zinc-800/40 transition-colors align-top"
                      >
                        <td className="py-2.5 px-3 text-xs font-mono text-zinc-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {subjName ? (
                            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: subjColor }}
                              />
                              <span className="max-w-[110px] truncate">
                                {subjName}
                              </span>
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-100 whitespace-pre-wrap break-words max-w-[240px]">
                          {card.front}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-300 whitespace-pre-wrap break-words max-w-[260px]">
                          {card.back}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/30 text-sky-300 font-mono">
                            {card.easyCount}/{EASY_ARCHIVE_THRESHOLD} Easy
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onRestoreArchivedCard(card.id)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-emerald-300 hover:bg-zinc-800 transition-colors"
                              title="Restore back to active flashcards.json (resets Easy count to 0)"
                            >
                              <ArchiveRestore className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteArchivedCard(card.id)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                              title="Permanently remove from backup"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
