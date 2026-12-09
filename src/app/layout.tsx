import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RecallDeck — Simple Anki-Style Flashcards",
  description:
    "Simple spaced-repetition flashcard study tool with local JSON persistence, subjects, and Hard/Medium/Easy adaptive practice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090b10] text-zinc-100 antialiased selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}
