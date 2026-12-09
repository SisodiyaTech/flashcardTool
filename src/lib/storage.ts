import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type {
  CardState,
  Difficulty,
  Flashcard,
  FlashcardStore,
  Subject,
} from "@/types/flashcard";

export const DATA_DIR = path.join(process.cwd(), "data");
export const DATA_FILE = path.join(DATA_DIR, "flashcards.json");

function createSeedStore(): FlashcardStore {
  const now = new Date().toISOString();
  const jsSubjectId = "subj-js-react";
  const gkSubjectId = "subj-study-demo";

  const subjects: Subject[] = [
    {
      id: jsSubjectId,
      name: "JavaScript & React",
      color: "#10b981",
      createdAt: now,
    },
    {
      id: gkSubjectId,
      name: "System Design & Core",
      color: "#6366f1",
      createdAt: now,
    },
  ];

  const cards: Flashcard[] = [
    {
      id: "card-seed-1",
      subjectId: jsSubjectId,
      front: "What is a Closure in JavaScript?",
      back: "A closure is a function bundled together with its lexical environment, allowing it to access outer scope variables even after the outer function has returned.",
      state: "new",
      lapses: 0,
      easeFactor: 2.5,
      intervalMinutes: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "card-seed-2",
      subjectId: jsSubjectId,
      front: "Why do we use a `key` prop in React lists?",
      back: "Keys give each list element a stable identity so React can track additions, removals, and reorders efficiently during reconciliation without unnecessary DOM recreation.",
      state: "new",
      lapses: 0,
      easeFactor: 2.5,
      intervalMinutes: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "card-seed-3",
      subjectId: gkSubjectId,
      front: "What is Spaced Repetition (Anki method)?",
      back: "A learning technique that schedules harder items at shorter intervals and easier items at progressively longer intervals to strengthen long-term memory recall.",
      state: "new",
      lapses: 0,
      easeFactor: 2.5,
      intervalMinutes: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { subjects, cards };
}

export async function readStore(): Promise<FlashcardStore> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<FlashcardStore>;
    return {
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
    };
  } catch {
    const seed = createSeedStore();
    await writeStore(seed);
    return seed;
  }
}

export async function writeStore(store: FlashcardStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(store, null, 2), "utf-8");
  await fs.rename(tmpFile, DATA_FILE);
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export interface ReviewOutcome {
  state: CardState;
  easeFactor: number;
  intervalMinutes: number;
  repetitions: number;
  lapses: number;
}

/**
 * Pure SM-2 + Anki learning-step calculator shared by server persistence and UI previews.
 */
export function computeNextReview(
  card: Flashcard,
  rating: Difficulty
): ReviewOutcome {
  const prevState: CardState =
    card.state ?? (card.repetitions > 0 ? "review" : "new");
  let easeFactor = card.easeFactor || 2.5;
  let intervalMinutes = card.intervalMinutes || 0;
  let repetitions = card.repetitions || 0;
  let lapses = card.lapses || 0;
  let state: CardState = prevState;

  if (rating === "hard") {
    if (prevState === "review") lapses += 1;
    state = "learning";
    intervalMinutes = 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    repetitions = 0;
  } else if (rating === "medium") {
    if (prevState === "new" || repetitions === 0) {
      state = "learning";
      intervalMinutes = 10;
      repetitions = 1;
    } else if (prevState === "learning") {
      state = "review";
      intervalMinutes = 60 * 24; // Graduate to 1 day
      repetitions += 1;
    } else {
      state = "review";
      intervalMinutes = Math.min(
        60 * 24 * 60,
        Math.max(60 * 24, Math.round(intervalMinutes * Math.max(1.2, easeFactor * 0.8)))
      );
      repetitions += 1;
    }
    easeFactor = Math.max(1.3, Number((easeFactor - 0.05).toFixed(2)));
  } else {
    // easy
    if (prevState === "new" || repetitions === 0) {
      state = "review";
      intervalMinutes = 60 * 24 * 3; // 3 days for instant recall
      repetitions = 1;
    } else if (prevState === "learning") {
      state = "review";
      intervalMinutes = 60 * 24 * 2; // 2 days after graduating from learning
      repetitions += 1;
    } else {
      state = "review";
      intervalMinutes = Math.min(
        60 * 24 * 90,
        Math.max(60 * 24 * 2, Math.round(intervalMinutes * easeFactor))
      );
      repetitions += 1;
    }
    easeFactor = Math.min(3.0, Number((easeFactor + 0.15).toFixed(2)));
  }

  return { state, easeFactor, intervalMinutes, repetitions, lapses };
}

export function scheduleCardReview(
  card: Flashcard,
  rating: Difficulty
): Flashcard {
  const now = Date.now();
  const outcome = computeNextReview(card, rating);
  const dueAt = new Date(now + outcome.intervalMinutes * 60 * 1000).toISOString();

  return {
    ...card,
    ...outcome,
    lastRating: rating,
    dueAt,
    updatedAt: new Date(now).toISOString(),
  };
}
