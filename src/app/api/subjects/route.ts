import { NextRequest, NextResponse } from "next/server";
import { generateId, readStore, writeStore } from "@/lib/storage";
import type { Subject } from "@/types/flashcard";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const color = String(body.color ?? "#10b981").trim() || "#10b981";

    if (!name) {
      return NextResponse.json(
        { error: "Subject name is required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const duplicate = store.subjects.some(
      (s) => s.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "A subject with this name already exists." },
        { status: 409 }
      );
    }

    const subject: Subject = {
      id: generateId("subj"),
      name,
      color,
      createdAt: new Date().toISOString(),
    };

    store.subjects.push(subject);
    await writeStore(store);

    return NextResponse.json({ subject }, { status: 201 });
  } catch (err) {
    console.error("Failed to create subject:", err);
    return NextResponse.json(
      { error: "Failed to create subject" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const name = body.name !== undefined ? String(body.name).trim() : undefined;
    const color =
      body.color !== undefined ? String(body.color).trim() : undefined;

    if (!id) {
      return NextResponse.json(
        { error: "Subject id is required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const index = store.subjects.findIndex((s) => s.id === id);
    if (index === -1) {
      return NextResponse.json(
        { error: "Subject not found." },
        { status: 404 }
      );
    }

    if (name !== undefined) {
      if (!name) {
        return NextResponse.json(
          { error: "Subject name cannot be empty." },
          { status: 400 }
        );
      }
      store.subjects[index].name = name;
    }
    if (color !== undefined && color) {
      store.subjects[index].color = color;
    }

    await writeStore(store);
    return NextResponse.json({ subject: store.subjects[index] });
  } catch (err) {
    console.error("Failed to update subject:", err);
    return NextResponse.json(
      { error: "Failed to update subject" },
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
        { error: "Subject id is required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const exists = store.subjects.some((s) => s.id === id);
    if (!exists) {
      return NextResponse.json(
        { error: "Subject not found." },
        { status: 404 }
      );
    }

    store.subjects = store.subjects.filter((s) => s.id !== id);
    store.cards = store.cards.filter((c) => c.subjectId !== id);
    await writeStore(store);

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    console.error("Failed to delete subject:", err);
    return NextResponse.json(
      { error: "Failed to delete subject" },
      { status: 500 }
    );
  }
}
