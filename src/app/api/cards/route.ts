import { NextRequest, NextResponse } from "next/server";
import {
  generateId,
  rateAndMaybeArchiveCard,
  readStore,
  withStoreLock,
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

    const result = await withStoreLock(async () => {
      const store = await readStore();
      const subjectExists = store.subjects.some((s) => s.id === subjectId);
      if (!subjectExists) {
        return { error: "Selected subject does not exist.", status: 404 as const };
      }

      const now = new Date().toISOString();
      const card: Flashcard = {
        id: generateId("card"),
        subjectId,
        front,
        back,
        state: "new",
        lapses: 0,
        easyCount: 0,
        easeFactor: 2.5,
        intervalMinutes: 0,
        repetitions: 0,
        dueAt: now,
        createdAt: now,
        updatedAt: now,
      };

      store.cards.unshift(card);
      await writeStore(store);
      return { card, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ card: result.card }, { status: 201 });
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

    // Mode 1: Record a study review rating (hard / medium / easy) & auto-archive at 50 Easy clicks
    if (body.rating !== undefined) {
      const rating = String(body.rating) as Difficulty;
      if (!VALID_RATINGS.includes(rating)) {
        return NextResponse.json(
          { error: "rating must be hard, medium, or easy." },
          { status: 400 }
        );
      }

      const outcome = await rateAndMaybeArchiveCard(id, rating);
      if (!outcome) {
        return NextResponse.json({ error: "Card not found." }, { status: 404 });
      }

      return NextResponse.json({
        card: outcome.card,
        archived: outcome.archived,
        archivedCard: outcome.archivedCard,
        totalArchived: outcome.totalArchived,
      });
    }

    // Mode 2: Edit front / back / subjectId / resetProgress
    const outcome = await withStoreLock(async () => {
      const store = await readStore();
      const index = store.cards.findIndex((c) => c.id === id);
      if (index === -1) {
        return { error: "Card not found.", status: 404 as const };
      }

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
        return {
          error: "Front and Back cannot be empty.",
          status: 400 as const,
        };
      }

      const now = new Date().toISOString();
      store.cards[index] = {
        ...current,
        front: nextFront,
        back: nextBack,
        subjectId: nextSubjectId,
        ...(body.resetProgress
          ? {
              state: "new",
              lapses: 0,
              easyCount: 0,
              easeFactor: 2.5,
              intervalMinutes: 0,
              repetitions: 0,
              lastRating: undefined,
              lastPracticedAt: undefined,
              dueAt: now,
            }
          : {}),
        updatedAt: now,
      };

      await writeStore(store);
      return { card: store.cards[index], status: 200 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json(
        { error: outcome.error },
        { status: outcome.status }
      );
    }

    return NextResponse.json({ card: outcome.card });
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

    const deleted = await withStoreLock(async () => {
      const store = await readStore();
      const exists = store.cards.some((c) => c.id === id);
      if (!exists) {
        return false;
      }

      store.cards = store.cards.filter((c) => c.id !== id);
      await writeStore(store);
      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Card not found." }, { status: 404 });
    }

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    console.error("Failed to delete card:", err);
    return NextResponse.json(
      { error: "Failed to delete card" },
      { status: 500 }
    );
  }
}
