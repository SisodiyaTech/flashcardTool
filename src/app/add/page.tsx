"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FolderPlus,
  Keyboard,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import type { Flashcard, Subject } from "@/types/flashcard";

export default function FastAddPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recentCards, setRecentCards] = useState<Flashcard[]>([]);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [showNewSubject, setShowNewSubject] = useState(false);

  const frontRef = useRef<HTMLTextAreaElement>(null);
  const backRef = useRef<HTMLTextAreaElement>(null);
  const saveBtnRef = useRef<HTMLButtonElement>(null);

  const loadSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load subjects");
      const data = await res.json();
      const loaded: Subject[] = data.subjects ?? [];
      setSubjects(loaded);
      if (loaded.length > 0) {
        setSubjectId((prev) => prev || loaded[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  // Auto-focus Front on initial mount once subjects are ready
  useEffect(() => {
    if (subjects.length > 0) {
      frontRef.current?.focus();
    }
  }, [subjects.length]);

  const focusFront = () => {
    requestAnimationFrame(() => {
      frontRef.current?.focus();
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const f = front.trim();
    const b = back.trim();
    if (!subjectId || !f || !b || saving) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, front: f, back: b }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save card");
        return;
      }

      setRecentCards((prev) => [data.card, ...prev]);
      setFront("");
      setBack("");
      setStatusMsg(`Saved! Ready for next card`);
      focusFront();
    } catch {
      setError("Network error while saving");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed, color: "#10b981" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not create subject");
      return;
    }
    setSubjects((prev) => [...prev, data.subject]);
    setSubjectId(data.subject.id);
    setNewSubjectName("");
    setShowNewSubject(false);
    focusFront();
  };

  const handleDeleteRecent = async (id: string) => {
    const res = await fetch(`/api/cards?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setRecentCards((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const activeSubject = subjects.find((s) => s.id === subjectId);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-zinc-800/80 bg-[#090b10]/90 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Study</span>
            </Link>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <h1 className="text-sm sm:text-base font-semibold text-zinc-100">
                Fast Add Flashcards
              </h1>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-zinc-400 bg-zinc-900/80 border border-zinc-800 px-3 py-1.5 rounded-xl">
            <Keyboard className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono">
                Tab
              </kbd>{" "}
              Next field •{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono">
                Enter
              </kbd>{" "}
              Save &amp; jump to Front
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Subject Selector Bar */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-zinc-400 mr-1">
              Subject:
            </span>
            {subjects.map((s) => (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setSubjectId(s.id);
                  focusFront();
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-2 border ${
                  subjectId === s.id
                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.name}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowNewSubject((v) => !v)}
            className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 font-medium"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Subject</span>
          </button>
        </div>

        {showNewSubject && (
          <form
            onSubmit={handleCreateSubject}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 flex gap-2"
          >
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="Enter new subject name..."
              className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
              autoFocus
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </form>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Keyboard-First Add Form */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 sm:p-8 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Adding to:{" "}
              <strong className="text-emerald-400">
                {activeSubject?.name ?? "Select a subject"}
              </strong>
            </span>
            {statusMsg && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {statusMsg} ({recentCards.length} added)
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="fast-front"
              className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2"
            >
              <span>1. Front (Question)</span>
              <span className="text-[11px] font-normal normal-case text-zinc-500">
                Press Tab to move to Back
              </span>
            </label>
            <textarea
              id="fast-front"
              ref={frontRef}
              rows={3}
              value={front}
              onChange={(e) => {
                setFront(e.target.value);
                if (statusMsg) setStatusMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  backRef.current?.focus();
                }
              }}
              placeholder="Type your question here..."
              className="w-full rounded-2xl bg-zinc-950 border border-zinc-800 px-4 py-3 text-base text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/70 resize-y"
              required
            />
          </div>

          <div>
            <label
              htmlFor="fast-back"
              className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-emerald-400/90 mb-2"
            >
              <span>2. Back (Answer)</span>
              <span className="text-[11px] font-normal normal-case text-zinc-500">
                Enter to Save • Shift+Enter for new line • Tab to Save button
              </span>
            </label>
            <textarea
              id="fast-back"
              ref={backRef}
              rows={4}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSave();
                } else if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  saveBtnRef.current?.focus();
                }
              }}
              placeholder="Type the answer here, then press Enter to save..."
              className="w-full rounded-2xl bg-zinc-950 border border-zinc-800 px-4 py-3 text-base text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/70 resize-y"
              required
            />
          </div>

          <button
            ref={saveBtnRef}
            type="submit"
            disabled={!subjectId || !front.trim() || !back.trim() || saving}
            className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 focus:ring-2 focus:ring-emerald-300 focus:outline-none text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving ? "Saving..." : "Save Card & Return to Front (Enter)"}
            </span>
          </button>
        </form>

        {/* Session Added Cards Preview (Compact Table) */}
        {recentCards.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Added in This Session ({recentCards.length})
            </h2>
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-zinc-950/80 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="py-2 px-3 w-10">#</th>
                      <th className="py-2 px-3">Front</th>
                      <th className="py-2 px-3">Back</th>
                      <th className="py-2 px-3 text-right w-14">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {recentCards.map((card, idx) => (
                      <tr key={card.id} className="hover:bg-zinc-800/40 align-top">
                        <td className="py-2 px-3 text-xs font-mono text-zinc-500">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3 text-zinc-100 whitespace-pre-wrap">
                          {card.front}
                        </td>
                        <td className="py-2 px-3 text-zinc-300 whitespace-pre-wrap">
                          {card.back}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => handleDeleteRecent(card.id)}
                            className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                            title="Delete card"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
