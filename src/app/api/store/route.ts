import { NextResponse } from "next/server";
import {
  BACKUP_FILE,
  DATA_FILE,
  readBackupStore,
  readStore,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [store, backup] = await Promise.all([
      readStore(),
      readBackupStore(),
    ]);
    return NextResponse.json({
      ...store,
      archivedCards: backup.archivedCards,
      filePath: DATA_FILE,
      backupFilePath: BACKUP_FILE,
    });
  } catch (err) {
    console.error("Failed to read flashcard store:", err);
    return NextResponse.json(
      { error: "Failed to read local flashcards.json" },
      { status: 500 }
    );
  }
}
