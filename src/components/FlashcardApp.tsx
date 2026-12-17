"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Brain, Database, FolderKanban, GraduationCap, Zap } from "lucide-react";
import StudyDeck, { type RatingOutcomePayload } from "@/components/StudyDeck";
import ManageStudio from "@/components/ManageStudio";
import type {
  ArchivedFlashcard,
  Difficulty,
  Flashcard,
  Subject,
} from "@/types/flashcard";

export default function FlashcardApp() {
  const [tab, setTab] = useState<"study" | "manage">("study");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [archivedCards, setArchivedCards] = useState<ArchivedFlashcard[]>([]);
  const [filePath, setFilePath] = useState("");
  const [backupFilePath, setBackupFilePath] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStore = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/store", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load local JSON store");
      const data = await res.json();
      setSubjects(data.subjects ?? []);
      setCards(data.cards ?? []);
      setArchivedCards(data.archivedCards ?? []);
      setFilePath(data.filePath ?? "");
      setBackupFilePath(data.backupFilePath ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  const handleRateCard = async (
    cardId: string,
    rating: Difficulty
  ): Promise<RatingOutcomePayload | null> => {
    const res = await fetch("/api/cards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cardId, rating }),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      card: Flashcard;
      archived?: boolean;
      archivedCard?: ArchivedFlashcard;
    };

    if (data.archived && data.archivedCard) {
      const archivedItem = data.archivedCard;
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setArchivedCards((prev) => [
        archivedItem,
        ...prev.filter((c) => c.id !== archivedItem.id),
      ]);
      return {
        card: data.card,
        archived: true,
        archivedCard: archivedItem,
      };
    }

    setCards((prev) => prev.map((c) => (c.id === data.card.id ? data.card : c)));
    return { card: data.card, archived: false };
  };

  const handleCreateSubject = async (
    name: string,
    color: string
  ): Promise<Subject | null> => {
    setError(null);
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, color }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not create subject");
      return null;
    }
    setSubjects((prev) => [...prev, data.subject]);
    return data.subject;
  };

  const handleRenameSubject = async (id: string, name: string) => {
    const res = await fetch("/api/subjects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name }),
    });
    if (!res.ok) return;
    const { subject } = (await res.json()) as { subject: Subject };
    setSubjects((prev) => prev.map((s) => (s.id === id ? subject : s)));
  };

  const handleDeleteSubject = async (id: string) => {
    const res = await fetch(`/api/subjects?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setCards((prev) => prev.filter((c) => c.subjectId !== id));
  };

  const handleCreateCard = async (
    subjectId: string,
    front: string,
    back: string
  ) => {
    setError(null);
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId, front, back }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save card");
      return;
    }
    setCards((prev) => [data.card, ...prev]);
  };

  const handleUpdateCard = async (
    id: string,
    data: {
      subjectId?: string;
      front?: string;
      back?: string;
      resetProgress?: boolean;
    }
  ) => {
    const res = await fetch("/api/cards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    if (!res.ok) return;
    const { card } = (await res.json()) as { card: Flashcard };
    setCards((prev) => prev.map((c) => (c.id === id ? card : c)));
  };

  const handleDeleteCard = async (id: string) => {
    const res = await fetch(`/api/cards?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleRestoreArchivedCard = async (id: string) => {
    const res = await fetch("/api/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    await loadStore();
  };

  const handleDeleteArchivedCard = async (id: string) => {
    const res = await fetch(`/api/backup?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setArchivedCards((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#090b10]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-zinc-100">
                RecallDeck
              </h1>
              <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                <Database className="w-3 h-3 text-emerald-500/80" />
                <span>Random Daily Practice • 50x Easy Auto-Backup</span>
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 bg-zinc-900/90 border border-zinc-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setTab("study")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                tab === "study"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Study Practice</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("manage")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                tab === "manage"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>
                Manage ({cards.length}
                {archivedCards.length > 0 ? ` • ${archivedCards.length} backed up` : ""})
              </span>
            </button>
            <Link
              href="/add"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-emerald-300 hover:bg-emerald-500/15 border border-emerald-500/30 transition-all"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Fast Add</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/50 p-16 text-center text-sm text-zinc-400">
            Loading your flashcards from local JSON...
          </div>
        ) : tab === "study" ? (
          <StudyDeck
            subjects={subjects}
            cards={cards}
            archivedCount={archivedCards.length}
            onRateCard={handleRateCard}
            onGoToManage={() => setTab("manage")}
          />
        ) : (
          <ManageStudio
            subjects={subjects}
            cards={cards}
            archivedCards={archivedCards}
            filePath={filePath}
            backupFilePath={backupFilePath}
            onCreateSubject={handleCreateSubject}
            onRenameSubject={handleRenameSubject}
            onDeleteSubject={handleDeleteSubject}
            onCreateCard={handleCreateCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onRestoreArchivedCard={handleRestoreArchivedCard}
            onDeleteArchivedCard={handleDeleteArchivedCard}
          />
        )}
      </main>
    </div>
  );
}
