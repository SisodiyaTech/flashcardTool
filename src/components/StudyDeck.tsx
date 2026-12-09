"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Difficulty, Flashcard, Subject } from "@/types/flashcard";

interface StudyDeckProps {
  subjects: Subject[];
  cards: Flashcard[];
  onRateCard: (cardId: string, rating: Difficulty) => Promise<Flashcard | null>;
  onGoToManage: () => void;
}

function formatIntervalMinutes(mins: number): string {
  if (mins < 60) return `${mins} min`;
  if (mins < 1440) return `${Math.round(mins / 60)} hr`;
  const days = Math.round(mins / 1440);
  return days === 1 ? "1 day" : `${days} days`;
}

function previewNextInterval(card: Flashcard, rating: Difficulty): string {
  const prevState = card.state ?? (card.repetitions > 0 ? "review" : "new");
  const ease = card.easeFactor || 2.5;
  const prev = card.intervalMinutes || 0;
  const reps = card.repetitions || 0;

  if (rating === "hard") return "1 min • re-queue";
  if (rating === "medium") {
    if (prevState === "new" || reps === 0) return "10 min";
    if (prevState === "learning") return "1 day";
    const mins = Math.min(
      60 * 24 * 60,
      Math.max(60 * 24, Math.round(prev * Math.max(1.2, ease * 0.8)))
    );
    return formatIntervalMinutes(mins);
  }
  if (prevState === "new" || reps === 0) return "3 days";
  if (prevState === "learning") return "2 days";
  const mins = Math.min(
    60 * 24 * 90,
    Math.max(60 * 24 * 2, Math.round(prev * ease))
  );
  return formatIntervalMinutes(mins);
}

export default function StudyDeck({
  subjects,
  cards,
  onRateCard,
  onGoToManage,
}: StudyDeckProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionStats, setSessionStats] = useState({
    reviewed: 0,
    hard: 0,
    medium: 0,
    easy: 0,
  });

  // Keep a ref to latest cards so rating a card does NOT trigger queue rebuild
  // and wipe out in-session re-queueing for Hard/Medium cards.
  const cardsRef = useRef<Flashcard[]>(cards);
  cardsRef.current = cards;

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const cardMap = useMemo(() => {
    const map = new Map<string, Flashcard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const buildQueue = useCallback((subjectId: string, includeAll: boolean) => {
    const now = Date.now();
    const sourceCards = cardsRef.current;
    const scoped =
      subjectId === "all"
        ? sourceCards
        : sourceCards.filter((c) => c.subjectId === subjectId);

    const candidates = includeAll
      ? [...scoped]
      : scoped.filter((c) => new Date(c.dueAt).getTime() <= now);

    // Priority: Hard/Lapsed learning cards -> Medium -> New -> Overdue Review
    candidates.sort((a, b) => {
      const priorityScore = (c: Flashcard) => {
        if (c.lastRating === "hard") return 0 - (c.lapses ?? 0) * 0.1;
        if (c.lastRating === "medium") return 1;
        if ((c.state ?? "new") === "new" || c.repetitions === 0) return 2;
        return 3;
      };
      const diff = priorityScore(a) - priorityScore(b);
      if (diff !== 0) return diff;
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });

    // Deduplicate IDs safely
    const uniqueIds = Array.from(new Set(candidates.map((c) => c.id)));
    setQueueIds(uniqueIds);
    setRevealed(false);
  }, []);

  // Only rebuild when subject filter or practiceAllMode changes (or initial cards load)
  const cardsCount = cards.length;
  useEffect(() => {
    buildQueue(selectedSubjectId, practiceAllMode);
  }, [selectedSubjectId, practiceAllMode, cardsCount === 0, buildQueue]);

  const activeCard = queueIds.length > 0 ? cardMap.get(queueIds[0]) ?? null : null;
  const activeSubject = activeCard
    ? subjectMap.get(activeCard.subjectId)
    : undefined;

  const totalInScope = useMemo(() => {
    return selectedSubjectId === "all"
      ? cards.length
      : cards.filter((c) => c.subjectId === selectedSubjectId).length;
  }, [cards, selectedSubjectId]);

  const dueCountBySubject = useMemo(() => {
    const now = Date.now();
    const counts = new Map<string, number>();
    let totalDue = 0;
    for (const c of cards) {
      if (new Date(c.dueAt).getTime() <= now) {
        totalDue += 1;
        counts.set(c.subjectId, (counts.get(c.subjectId) ?? 0) + 1);
      }
    }
    return { totalDue, counts };
  }, [cards]);

  const handleRate = useCallback(
    async (rating: Difficulty) => {
      if (!activeCard || submitting) return;
      setSubmitting(true);
      await onRateCard(activeCard.id, rating);

      setSessionStats((prev) => ({
        reviewed: prev.reviewed + 1,
        hard: prev.hard + (rating === "hard" ? 1 : 0),
        medium: prev.medium + (rating === "medium" ? 1 : 0),
        easy: prev.easy + (rating === "easy" ? 1 : 0),
      }));

      setQueueIds((prev) => {
        const rest = prev.slice(1);
        if (rating === "hard") {
          const insertAt = Math.min(2, rest.length);
          const next = [...rest];
          next.splice(insertAt, 0, activeCard.id);
          return next;
        }
        if (rating === "medium" && rest.length >= 3) {
          const next = [...rest];
          next.splice(Math.min(5, next.length), 0, activeCard.id);
          return next;
        }
        return rest;
      });

      setRevealed(false);
      setSubmitting(false);
    },
    [activeCard, submitting, onRateCard]
  );

  // Keyboard shortcuts: Space = Show Answer, 1 = Hard, 2 = Medium, 3 = Easy
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (!activeCard) return;

      if (e.code === "Space" && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        if (e.key === "1") handleRate("hard");
        else if (e.key === "2") handleRate("medium");
        else if (e.key === "3") handleRate("easy");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCard, revealed, handleRate]);

  return (
    <div className="space-y-6">
      {/* Subject Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedSubjectId("all");
              setPracticeAllMode(false);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-2 border ${
              selectedSubjectId === "all"
                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                : "bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Subjects</span>
            <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-[11px] text-zinc-300">
              {dueCountBySubject.totalDue} due
            </span>
          </button>

          {subjects.map((subj) => {
            const due = dueCountBySubject.counts.get(subj.id) ?? 0;
            const active = selectedSubjectId === subj.id;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  setSelectedSubjectId(subj.id);
                  setPracticeAllMode(false);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-2 border ${
                  active
                    ? "bg-zinc-800/90 border-emerald-500/50 text-white"
                    : "bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: subj.color }}
                />
                <span>{subj.name}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-zinc-800/90 text-[11px] text-zinc-300">
                  {due}
                </span>
              </button>
            );
          })}
        </div>

        {/* Session Counters */}
        <div className="flex items-center gap-3 text-xs text-zinc-400 bg-zinc-900/70 border border-zinc-800 rounded-xl px-3.5 py-2">
          <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            {sessionStats.reviewed} reviewed
          </span>
          <span className="text-zinc-700">|</span>
          <span className="text-rose-400">{sessionStats.hard} Hard</span>
          <span className="text-amber-400">{sessionStats.medium} Med</span>
          <span className="text-emerald-400">{sessionStats.easy} Easy</span>
        </div>
      </div>

      {/* Study Card Stage */}
      {totalInScope === 0 ? (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/50 p-10 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700 flex items-center justify-center mx-auto text-emerald-400">
            <Brain className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-semibold text-zinc-100">
            No flashcards in this subject yet
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Use Fast Add to quickly type Front &amp; Back flashcards using only
            your keyboard.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/add"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition-colors"
            >
              <Zap className="w-4 h-4" />
              <span>Fast Add Cards</span>
            </Link>
            <button
              type="button"
              onClick={onGoToManage}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-sm border border-zinc-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Manage Subjects</span>
            </button>
          </div>
        </div>
      ) : !activeCard ? (
        <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-b from-zinc-900/90 to-zinc-950 p-10 sm:p-14 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-zinc-100">
              All due cards completed!
            </h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Cards marked <span className="text-rose-400">Hard</span> or{" "}
              <span className="text-amber-400">Medium</span> return sooner,
              while <span className="text-emerald-400">Easy</span> cards are
              scheduled days ahead.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setPracticeAllMode(true);
                buildQueue(selectedSubjectId, true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Practice All Cards Again ({totalInScope})</span>
            </button>
            <Link
              href="/add"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-sm border border-zinc-700 transition-colors"
            >
              <Zap className="w-4 h-4 text-emerald-400" />
              <span>Fast Add Cards</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 shadow-2xl overflow-hidden">
            {/* Top Metadata Bar */}
            <div className="px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/40">
              <div className="flex items-center gap-2.5">
                {activeSubject && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-zinc-800/90 text-zinc-200 border border-zinc-700/70">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: activeSubject.color }}
                    />
                    {activeSubject.name}
                  </span>
                )}
                {activeCard.lastRating ? (
                  <span
                    className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border capitalize ${
                      activeCard.lastRating === "hard"
                        ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                        : activeCard.lastRating === "medium"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    }`}
                  >
                    Last: {activeCard.lastRating}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-300">
                    New Card
                  </span>
                )}
              </div>

              <span className="text-xs text-zinc-400 font-mono">
                {queueIds.length} remaining in queue
              </span>
            </div>

            {/* Front (Question) */}
            <div className="p-7 sm:p-10 space-y-6">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-zinc-500 font-semibold mb-2">
                  Front • Question
                </div>
                <p className="text-xl sm:text-2xl font-medium text-zinc-100 leading-relaxed whitespace-pre-wrap">
                  {activeCard.front}
                </p>
              </div>

              {revealed && (
                <div className="pt-6 border-t border-zinc-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-emerald-400 font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Back • Answer</span>
                  </div>
                  <p className="text-base sm:text-lg text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {activeCard.back}
                  </p>
                </div>
              )}
            </div>

            {/* Action Footer */}
            <div className="px-6 py-5 bg-zinc-950/60 border-t border-zinc-800/80">
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  <span>Show Answer</span>
                  <span className="text-xs opacity-70 font-mono ml-1">
                    (Space)
                  </span>
                </button>
              ) : (
                <div className="space-y-3">
                  <p className="text-center text-xs text-zinc-400">
                    How well did you recall this?
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRate("hard")}
                      className="py-3 px-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 transition-all flex flex-col items-center gap-1 disabled:opacity-50"
                    >
                      <span className="font-semibold text-sm">
                        Hard <span className="text-xs opacity-60">[1]</span>
                      </span>
                      <span className="text-[11px] text-rose-300/80">
                        {previewNextInterval(activeCard, "hard")}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRate("medium")}
                      className="py-3 px-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 transition-all flex flex-col items-center gap-1 disabled:opacity-50"
                    >
                      <span className="font-semibold text-sm">
                        Medium <span className="text-xs opacity-60">[2]</span>
                      </span>
                      <span className="text-[11px] text-amber-300/80">
                        {previewNextInterval(activeCard, "medium")}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRate("easy")}
                      className="py-3 px-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 transition-all flex flex-col items-center gap-1 disabled:opacity-50"
                    >
                      <span className="font-semibold text-sm">
                        Easy <span className="text-xs opacity-60">[3]</span>
                      </span>
                      <span className="text-[11px] text-emerald-300/80">
                        {previewNextInterval(activeCard, "easy")}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
