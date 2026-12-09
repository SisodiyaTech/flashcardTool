import { NextResponse } from "next/server";
import { DATA_FILE, readStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const store = await readStore();
    return NextResponse.json({
      ...store,
      filePath: DATA_FILE,
    });
  } catch (err) {
    console.error("Failed to read flashcard store:", err);
    return NextResponse.json(
      { error: "Failed to read local flashcards.json" },
      { status: 500 }
    );
  }
}
