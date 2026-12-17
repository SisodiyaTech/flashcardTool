import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import {
  EASY_ARCHIVE_THRESHOLD,
  type ArchivedFlashcard,
  type CardState,
  type Difficulty,
  type Flashcard,
  type FlashcardBackupStore,
  type FlashcardStore,
  type Subject,
} from "@/types/flashcard";

export const DATA_DIR = path.join(process.cwd(), "data");
export const DATA_FILE = path.join(DATA_DIR, "flashcards.json");
export const BACKUP_FILE = path.join(DATA_DIR, "flashcards-backup.json");

let writeMutex = Promise.resolve();

/**
 * Serializes store mutations so rapid consecutive rating clicks cannot race on file writes.
 */
export function withStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const run = writeMutex.then(task, task);
  writeMutex = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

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
      easyCount: 0,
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
      easyCount: 0,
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
      easyCount: 0,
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

async function writeJsonAtomically(filePath: string, payload: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpFile = `${filePath}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(payload, null, 2), "utf-8");
  await fs.rename(tmpFile, filePath);
}

export async function readStore(dataFile = DATA_FILE): Promise<FlashcardStore> {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  try {
    const raw = await fs.readFile(dataFile, "utf-8");
    const parsed = JSON.parse(raw) as Partial<FlashcardStore>;
    return {
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
    };
  } catch {
    const seed = createSeedStore();
    await writeStore(seed, dataFile);
    return seed;
  }
}

export async function writeStore(
  store: FlashcardStore,
  dataFile = DATA_FILE
): Promise<void> {
  await writeJsonAtomically(dataFile, store);
}

export async function readBackupStore(
  backupFile = BACKUP_FILE
): Promise<FlashcardBackupStore> {
  await fs.mkdir(path.dirname(backupFile), { recursive: true });
  try {
    const raw = await fs.readFile(backupFile, "utf-8");
    const parsed = JSON.parse(raw) as Partial<FlashcardBackupStore>;
    return {
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
      threshold:
        typeof parsed.threshold === "number"
          ? parsed.threshold
          : EASY_ARCHIVE_THRESHOLD,
      archivedCards: Array.isArray(parsed.archivedCards)
        ? parsed.archivedCards
        : [],
    };
  } catch {
    return {
      updatedAt: new Date().toISOString(),
      threshold: EASY_ARCHIVE_THRESHOLD,
      archivedCards: [],
    };
  }
}

export async function writeBackupStore(
  backup: FlashcardBackupStore,
  backupFile = BACKUP_FILE
): Promise<void> {
  await writeJsonAtomically(backupFile, backup);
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
  easyCount: number;
}

/**
 * Returns local start-of-tomorrow timestamp so any card rated today (Hard, Medium, or Easy)
 * leaves today's remaining queue until the next calendar day while staying available for explicit extra rounds.
 */
export function getStartOfNextLocalDay(nowMs = Date.now()): Date {
  const d = new Date(nowMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
}

/**
 * Updates review progress without locking Hard cards into a rapid repeat loop or locking Easy cards out for months.
 */
export function computeNextReview(
  card: Flashcard,
  rating: Difficulty
): ReviewOutcome {
  let easeFactor = card.easeFactor || 2.5;
  let repetitions = card.repetitions || 0;
  let lapses = card.lapses || 0;
  let easyCount = card.easyCount ?? 0;
  let state: CardState =
    card.state ?? (card.repetitions > 0 ? "review" : "new");

  // Schedule all rated cards for the next practice day (~1440 min max wait in today's session)
  // so today's queue strictly surfaces remaining unpracticed cards without repeating Hard cards.
  const intervalMinutes = 60 * 24;

  if (rating === "hard") {
    lapses += 1;
    state = "learning";
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else if (rating === "medium") {
    state = "review";
    repetitions += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.05).toFixed(2)));
  } else {
    state = "review";
    repetitions += 1;
    easyCount += 1;
    easeFactor = Math.min(3.0, Number((easeFactor + 0.1).toFixed(2)));
  }

  return { state, easeFactor, intervalMinutes, repetitions, lapses, easyCount };
}

export function scheduleCardReview(
  card: Flashcard,
  rating: Difficulty,
  nowMs = Date.now()
): Flashcard {
  const outcome = computeNextReview(card, rating);
  const nextDay = getStartOfNextLocalDay(nowMs);
  const nowIso = new Date(nowMs).toISOString();

  return {
    ...card,
    ...outcome,
    lastRating: rating,
    lastPracticedAt: nowIso,
    dueAt: nextDay.toISOString(),
    updatedAt: nowIso,
  };
}

export interface RateAndArchiveResult {
  card: Flashcard;
  archived: boolean;
  archivedCard?: ArchivedFlashcard;
  totalArchived: number;
}

/**
 * Records a review rating and automatically moves the card out of main `flashcards.json`
 * into `flashcards-backup.json` once `easyCount` reaches `EASY_ARCHIVE_THRESHOLD` (50).
 * Writes backup BEFORE removing from main JSON to prevent any data loss on crash.
 */
export async function rateAndMaybeArchiveCard(
  cardId: string,
  rating: Difficulty,
  paths: { dataFile?: string; backupFile?: string } = {}
): Promise<RateAndArchiveResult | null> {
  const dataFile = paths.dataFile ?? DATA_FILE;
  const backupFile = paths.backupFile ?? BACKUP_FILE;

  return withStoreLock(async () => {
    const store = await readStore(dataFile);
    const index = store.cards.findIndex((c) => c.id === cardId);
    if (index === -1) {
      return null;
    }

    const updatedCard = scheduleCardReview(store.cards[index], rating);
    const currentEasyCount = updatedCard.easyCount ?? 0;

    if (rating === "easy" && currentEasyCount >= EASY_ARCHIVE_THRESHOLD) {
      const subject = store.subjects.find(
        (s) => s.id === updatedCard.subjectId
      );
      const nowIso = new Date().toISOString();
      const archivedCard: ArchivedFlashcard = {
        ...updatedCard,
        easyCount: currentEasyCount,
        archivedAt: nowIso,
        archiveReason: "easy_50",
        ...(subject
          ? { subjectName: subject.name, subjectColor: subject.color }
          : {}),
      };

      const backup = await readBackupStore(backupFile);
      const deduped = backup.archivedCards.filter(
        (item) => item.id !== archivedCard.id
      );
      backup.archivedCards = [archivedCard, ...deduped];
      backup.updatedAt = nowIso;
      backup.threshold = EASY_ARCHIVE_THRESHOLD;

      // Persist backup first so the card is never lost if the second write fails.
      await writeBackupStore(backup, backupFile);

      store.cards = store.cards.filter((c) => c.id !== cardId);
      await writeStore(store, dataFile);

      return {
        card: updatedCard,
        archived: true,
        archivedCard,
        totalArchived: backup.archivedCards.length,
      };
    }

    store.cards[index] = updatedCard;
    await writeStore(store, dataFile);

    const backup = await readBackupStore(backupFile);
    return {
      card: updatedCard,
      archived: false,
      totalArchived: backup.archivedCards.length,
    };
  });
}

/**
 * Restores an archived flashcard from `flashcards-backup.json` back into active `flashcards.json`
 * with reset Easy count (`0`) so it can be practiced again if needed.
 */
export async function restoreArchivedCard(
  cardId: string,
  paths: { dataFile?: string; backupFile?: string } = {}
): Promise<Flashcard | null> {
  const dataFile = paths.dataFile ?? DATA_FILE;
  const backupFile = paths.backupFile ?? BACKUP_FILE;

  return withStoreLock(async () => {
    const backup = await readBackupStore(backupFile);
    const archivedIndex = backup.archivedCards.findIndex((c) => c.id === cardId);
    if (archivedIndex === -1) {
      return null;
    }

    const archived = backup.archivedCards[archivedIndex];
    const store = await readStore(dataFile);
    const nowIso = new Date().toISOString();

    let targetSubjectId = archived.subjectId;
    if (!store.subjects.some((s) => s.id === targetSubjectId)) {
      if (archived.subjectName) {
        const restoredSubject: Subject = {
          id: archived.subjectId || generateId("subj"),
          name: archived.subjectName,
          color: archived.subjectColor || "#10b981",
          createdAt: nowIso,
        };
        store.subjects.push(restoredSubject);
        targetSubjectId = restoredSubject.id;
      } else if (store.subjects[0]) {
        targetSubjectId = store.subjects[0].id;
      }
    }

    const restoredCard: Flashcard = {
      id: archived.id,
      subjectId: targetSubjectId,
      front: archived.front,
      back: archived.back,
      state: "new",
      lapses: archived.lapses ?? 0,
      easyCount: 0,
      easeFactor: 2.5,
      intervalMinutes: 0,
      repetitions: 0,
      dueAt: nowIso,
      createdAt: archived.createdAt,
      updatedAt: nowIso,
    };

    store.cards = [
      restoredCard,
      ...store.cards.filter((c) => c.id !== restoredCard.id),
    ];
    await writeStore(store, dataFile);

    backup.archivedCards = backup.archivedCards.filter((c) => c.id !== cardId);
    backup.updatedAt = nowIso;
    await writeBackupStore(backup, backupFile);

    return restoredCard;
  });
}
