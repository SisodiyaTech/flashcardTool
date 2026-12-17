"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  EASY_ARCHIVE_THRESHOLD,
  type ArchivedFlashcard,
  type Difficulty,
  type Flashcard,
  type Subject,
} from "@/types/flashcard";

export interface RatingOutcomePayload {
  card: Flashcard;
  archived: boolean;
  archivedCard?: ArchivedFlashcard;
}

interface StudyDeckProps {
  subjects: Subject[];
  cards: Flashcard[];
  archivedCount: number;
  onRateCard: (
    cardId: string,
    rating: Difficulty
  ) => Promise<RatingOutcomePayload | null>;
  onGoToManage: () => void;
}

/**
 * Unbiased Fisher-Yates shuffle so flashcards always appear in random order.
 */
function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function StudyDeck({
  subjects,
  cards,
  archivedCount,
  onRateCard,
  onGoToManage,
}: StudyDeckProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null);
  const [sessionStats, setSessionStats] = useState({
    reviewed: 0,
    hard: 0,
    medium: 0,
    easy: 0,
    archived: 0,
  });

  // Keep a ref to latest cards so rating a card does NOT rebuild or reshuffle the remaining queue.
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

    const randomized = shuffleArray(candidates);
    const uniqueIds = Array.from(new Set(randomized.map((c) => c.id)));
    setQueueIds(uniqueIds);
    setRevealed(false);
  }, []);

  // Build randomized queue when subject filter, mode, or initial data load changes.
  const hasCards = cards.length > 0;
  useEffect(() => {
    buildQueue(selectedSubjectId, practiceAllMode);
  }, [selectedSubjectId, practiceAllMode, hasCards, buildQueue]);

  // Filter out any IDs removed from main JSON (e.g. archived after 50 Easy clicks or deleted).
  const activeQueueIds = useMemo(
    () => queueIds.filter((id) => cardMap.has(id)),
    [queueIds, cardMap]
  );

  const activeCard =
    activeQueueIds.length > 0 ? cardMap.get(activeQueueIds[0]) ?? null : null;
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

  const handleReshuffleRemaining = () => {
    if (activeQueueIds.length <= 1) return;
    setQueueIds(shuffleArray(activeQueueIds));
    setRevealed(false);
  };

  const handleRate = useCallback(
    async (rating: Difficulty) => {
      if (!activeCard || submitting) return;
      setSubmitting(true);

      const ratedCard = activeCard;
      const result = await onRateCard(ratedCard.id, rating);

      if (result) {
        setSessionStats((prev) => ({
          reviewed: prev.reviewed + 1,
          hard: prev.hard + (rating === "hard" ? 1 : 0),
          medium: prev.medium + (rating === "medium" ? 1 : 0),
          easy: prev.easy + (rating === "easy" ? 1 : 0),
          archived: prev.archived + (result.archived ? 1 : 0),
        }));

        if (result.archived) {
          setArchiveNotice(
            `Mastered! "${ratedCard.front}" reached ${EASY_ARCHIVE_THRESHOLD} Easy clicks, was removed from flashcards.json, and saved to flashcards-backup.json.`
          );
        }

        // Advance cleanly to the next random remaining card — never re-queue Hard/Medium cards in this round.
        setQueueIds((prev) => prev.filter((id) => id !== ratedCard.id));
        setRevealed(false);
      }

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

  const currentEasyCount = activeCard?.easyCount ?? 0;
  const easyProgressPct = Math.min(
    100,
    Math.round((currentEasyCount / EASY_ARCHIVE_THRESHOLD) * 100)
  );
  const nextEasyCount = currentEasyCount + 1;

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
              {dueCountBySubject.totalDue} left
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
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 bg-zinc-900/70 border border-zinc-800 rounded-xl px-3.5 py-2">
          <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            {sessionStats.reviewed} reviewed
          </span>
          <span className="text-zinc-700">|</span>
          <span className="text-rose-400">{sessionStats.hard} Hard</span>
          <span className="text-amber-400">{sessionStats.medium} Med</span>
          <span className="text-emerald-400">{sessionStats.easy} Easy</span>
          {archivedCount > 0 && (
            <>
              <span className="text-zinc-700">|</span>
              <button
                type="button"
                onClick={onGoToManage}
                className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                title="View cards backed up after 50 Easy clicks"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{archivedCount} backed up</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Auto-Backup Notification Banner */}
      {archiveNotice && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Archive className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{archiveNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setArchiveNotice(null)}
            className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-300"
            aria-label="Dismiss archive notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Study Card Stage */}
      {totalInScope === 0 ? (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/50 p-10 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700 flex items-center justify-center mx-auto text-emerald-400">
            <Brain className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-semibold text-zinc-100">
            {archivedCount > 0
              ? "All cards in this deck mastered or no cards left"
              : "No flashcards in this subject yet"}
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Use Fast Add to create new flashcards, or inspect your mastered cards in
            Manage → Backup JSON.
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
              <span>Manage &amp; Backup</span>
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
              Today&apos;s practice is complete!
            </h2>
            <p className="text-sm text-zinc-400 max-w-lg mx-auto">
              All remaining flashcards for today have been reviewed in random order.
              Cards marked <span className="text-rose-400">Hard</span> won&apos;t repeat
              again today, and any card clicked{" "}
              <span className="text-emerald-400">
                Easy {EASY_ARCHIVE_THRESHOLD} times
              </span>{" "}
              automatically moves to your backup JSON.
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
              <span>Start Another Random Round ({totalInScope})</span>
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
              <div className="flex flex-wrap items-center gap-2">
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

                <span
                  className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"
                  title="Card moves automatically to flashcards-backup.json after 50 Easy clicks"
                >
                  Easy: {currentEasyCount} / {EASY_ARCHIVE_THRESHOLD}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                {activeQueueIds.length > 1 && (
                  <button
                    type="button"
                    onClick={handleReshuffleRemaining}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-[11px] text-zinc-300 transition-colors"
                    title="Reshuffle remaining cards randomly"
                  >
                    <Shuffle className="w-3 h-3 text-emerald-400" />
                    <span>Shuffle</span>
                  </button>
                )}
                <span className="text-xs text-zinc-400 font-mono">
                  {activeQueueIds.length} remaining
                </span>
              </div>
            </div>

            {/* Thin Easy Mastery Progress Bar */}
            <div className="h-1 w-full bg-zinc-800/80">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${easyProgressPct}%` }}
              />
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
                    How well did you recall this? (Next card will load randomly)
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
                        Won&apos;t repeat today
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
                        Next random card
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
                        {nextEasyCount >= EASY_ARCHIVE_THRESHOLD
                          ? `${EASY_ARCHIVE_THRESHOLD}/${EASY_ARCHIVE_THRESHOLD} • Move to Backup!`
                          : `${nextEasyCount} / ${EASY_ARCHIVE_THRESHOLD} for backup`}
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
