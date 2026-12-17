import { NextRequest, NextResponse } from "next/server";
import {
  BACKUP_FILE,
  readBackupStore,
  restoreArchivedCard,
  withStoreLock,
  writeBackupStore,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const backup = await readBackupStore();
    return NextResponse.json({
      ...backup,
      backupFilePath: BACKUP_FILE,
    });
  } catch (err) {
    console.error("Failed to read backup store:", err);
    return NextResponse.json(
      { error: "Failed to read flashcards-backup.json" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Archived card id is required." },
        { status: 400 }
      );
    }

    const restoredCard = await restoreArchivedCard(id);
    if (!restoredCard) {
      return NextResponse.json(
        { error: "Archived card not found in backup." },
        { status: 404 }
      );
    }

    return NextResponse.json({ card: restoredCard });
  } catch (err) {
    console.error("Failed to restore archived card:", err);
    return NextResponse.json(
      { error: "Failed to restore archived card" },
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
        { error: "Archived card id is required." },
        { status: 400 }
      );
    }

    const deleted = await withStoreLock(async () => {
      const backup = await readBackupStore();
      const exists = backup.archivedCards.some((c) => c.id === id);
      if (!exists) return false;

      backup.archivedCards = backup.archivedCards.filter((c) => c.id !== id);
      backup.updatedAt = new Date().toISOString();
      await writeBackupStore(backup);
      return true;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "Archived card not found in backup." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    console.error("Failed to delete backup card:", err);
    return NextResponse.json(
      { error: "Failed to delete backup card" },
      { status: 500 }
    );
  }
}
