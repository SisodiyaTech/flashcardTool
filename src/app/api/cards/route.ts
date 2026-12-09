import { NextRequest, NextResponse } from "next/server";
import {
  generateId,
  readStore,
  scheduleCardReview,
  writeStore,
} from "@/lib/storage";
import type { Difficulty, Flashcard } from "@/types/flashcard";

export const dynamic = "force-dynamic";

const VALID_RATINGS: Difficulty[] = ["hard", "medium", "easy"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const subjectId = String(body.subjectId ?? "").trim();
    const front = String(body.front ?? "").trim();
    const back = String(body.back ?? "").trim();

    if (!subjectId || !front || !back) {
      return NextResponse.json(
        { error: "subjectId, front, and back are required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const subjectExists = store.subjects.some((s) => s.id === subjectId);
    if (!subjectExists) {
      return NextResponse.json(
        { error: "Selected subject does not exist." },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const card: Flashcard = {
      id: generateId("card"),
      subjectId,
      front,
      back,
      state: "new",
      lapses: 0,
      easeFactor: 2.5,
      intervalMinutes: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
      updatedAt: now,
    };

    store.cards.unshift(card);
    await writeStore(store);

    return NextResponse.json({ card }, { status: 201 });
  } catch (err) {
    console.error("Failed to create card:", err);
    return NextResponse.json(
      { error: "Failed to create card" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Card id is required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const index = store.cards.findIndex((c) => c.id === id);
    if (index === -1) {
      return NextResponse.json({ error: "Card not found." }, { status: 404 });
    }

    // Mode 1: Record a study review rating (hard / medium / easy)
    if (body.rating !== undefined) {
      const rating = String(body.rating) as Difficulty;
      if (!VALID_RATINGS.includes(rating)) {
        return NextResponse.json(
          { error: "rating must be hard, medium, or easy." },
          { status: 400 }
        );
      }
      store.cards[index] = scheduleCardReview(store.cards[index], rating);
      await writeStore(store);
      return NextResponse.json({ card: store.cards[index] });
    }

    // Mode 2: Edit front / back / subjectId / resetProgress
    const current = store.cards[index];
    const nextFront =
      body.front !== undefined ? String(body.front).trim() : current.front;
    const nextBack =
      body.back !== undefined ? String(body.back).trim() : current.back;
    const nextSubjectId =
      body.subjectId !== undefined
        ? String(body.subjectId).trim()
        : current.subjectId;

    if (!nextFront || !nextBack) {
      return NextResponse.json(
        { error: "Front and Back cannot be empty." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    store.cards[index] = {
      ...current,
      front: nextFront,
      back: nextBack,
      subjectId: nextSubjectId,
      ...(body.resetProgress
        ? {
            easeFactor: 2.5,
            intervalMinutes: 0,
            repetitions: 0,
            lastRating: undefined,
            dueAt: now,
          }
        : {}),
      updatedAt: now,
    };

    await writeStore(store);
    return NextResponse.json({ card: store.cards[index] });
  } catch (err) {
    console.error("Failed to update card:", err);
    return NextResponse.json(
      { error: "Failed to update card" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Card id is required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const exists = store.cards.some((c) => c.id === id);
    if (!exists) {
      return NextResponse.json({ error: "Card not found." }, { status: 404 });
    }

    store.cards = store.cards.filter((c) => c.id !== id);
    await writeStore(store);

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    console.error("Failed to delete card:", err);
    return NextResponse.json(
      { error: "Failed to delete card" },
      { status: 500 }
    );
  }
}
