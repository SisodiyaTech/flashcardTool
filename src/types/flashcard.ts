export type Difficulty = "hard" | "medium" | "easy";
export type CardState = "new" | "learning" | "review";

export const EASY_ARCHIVE_THRESHOLD = 50;

export interface Subject {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  front: string;
  back: string;
  state?: CardState;
  lapses?: number;
  easyCount?: number;
  easeFactor: number;
  intervalMinutes: number;
  repetitions: number;
  lastRating?: Difficulty;
  lastPracticedAt?: string;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArchivedFlashcard extends Flashcard {
  easyCount: number;
  archivedAt: string;
  archiveReason: "easy_50";
  subjectName?: string;
  subjectColor?: string;
}

export interface FlashcardStore {
  subjects: Subject[];
  cards: Flashcard[];
}

export interface FlashcardBackupStore {
  updatedAt: string;
  threshold: number;
  archivedCards: ArchivedFlashcard[];
}
