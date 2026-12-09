export type Difficulty = "hard" | "medium" | "easy";
export type CardState = "new" | "learning" | "review";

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
  easeFactor: number;
  intervalMinutes: number;
  repetitions: number;
  lastRating?: Difficulty;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardStore {
  subjects: Subject[];
  cards: Flashcard[];
}
