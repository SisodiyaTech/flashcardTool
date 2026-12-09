# RecallDeck — Local Anki-Style Flashcard Tool

A fast, local-first spaced-repetition flashcard study application built with **Next.js 15**, **React 19**, **TypeScript**, and **Tailwind CSS**. All subjects, cards, and review schedules are stored locally in `data/flashcards.json`—no external database or account required.

---

## Features

- **Anki-Style Spaced Repetition (SM-2 + Learning Steps):** Adaptive scheduling with **Hard**, **Medium**, and **Easy** ratings, automatic ease-factor adjustments, and in-session re-queueing for missed cards.
- **Subject Organization:** Group flashcards into color-coded subjects with per-subject due counts.
- **Fast Add Mode (`/add`):** Keyboard-first rapid card creation (`Tab` → `Enter` → auto-focus back to Front).
- **Manage Studio:** Create, rename, and delete subjects; search, filter, edit, reset progress, or delete flashcards; export a full JSON backup anytime.
- **100% Local Persistence:** Reads and writes directly to `data/flashcards.json` on your machine via Next.js API routes.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router + Turbopack)
- **UI:** React 19, Tailwind CSS, Lucide Icons
- **Language:** TypeScript
- **Storage:** Local JSON (`data/flashcards.json`)

---

## Getting Started (Run Locally)

### Prerequisites

- **Node.js** 18.18+ (or 20+ recommended)
- **npm** (comes with Node.js)

### Installation & Run

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SisodiyaTech/flashcardTool.git
   cd flashcardTool
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open in your browser:**
   Visit [http://localhost:3000](http://localhost:3000)

> On first run, if `data/flashcards.json` does not exist, the app automatically creates it with sample subjects and starter flashcards.

---

## Complete Usage Guide

### 1. Study Mode (`/` — Study Tab)

1. **Select a Subject:** Use the subject filter strip at the top to study **All Subjects** or focus on a specific subject. Each pill displays how many cards are currently due.
2. **Reveal the Answer:** Click **Show Answer** (or press `Space`).
3. **Rate Your Recall:** Choose how well you remembered the card:
   - **Hard (`1`)** — Resets repetitions, sets interval to **1 min**, lowers ease factor, and **re-queues** the card a couple of cards later in the same session.
   - **Medium (`2`)** — Moves new cards to **10 min**, graduates learning cards to **1 day**, or extends review intervals (`interval × max(1.2, ease × 0.8)`, up to 60 days).
   - **Easy (`3`)** — Jumps new cards to **3 days**, learning cards to **2 days**, or multiplies review intervals by the ease factor (up to 90 days) while increasing ease.
4. **Practice All Mode:** If all due cards are finished, click **Practice All** to review every card in the selected subject regardless of due date.

#### Study Keyboard Shortcuts
| Key | Action |
| --- | --- |
| `Space` | Reveal Answer |
| `1` | Rate **Hard** |
| `2` | Rate **Medium** |
| `3` | Rate **Easy** |

---

### 2. Fast Add Mode (`/add`)

Click **Fast Add** in the top navigation bar (or visit `http://localhost:3000/add`) for high-speed card entry without touching your mouse:

1. Pick a **Subject** from the top bar (or click **New Subject** to create one inline).
2. Type your question in **1. Front (Question)**.
3. Press `Tab` to jump to **2. Back (Answer)**.
4. Type the answer (use `Shift + Enter` if you need a newline).
5. Press `Enter` to save the card—focus automatically returns to the **Front** field for the next card.
6. Recently added cards appear in a compact table below so you can verify or delete mistakes immediately.

---

### 3. Manage Studio (`/` — Manage Tab)

Switch to the **Manage** tab on the home page to organize your deck:

- **Subjects:** Create new subjects with custom colors, rename existing ones inline, or delete a subject (deleting a subject also removes its cards).
- **Cards:** Add new cards, click **Edit** on any card to update its Front/Back/Subject, **Reset** a card's spaced-repetition progress back to `new`, or delete cards.
- **Search & Filter:** Filter cards by subject and search across both Front and Back text in real time.
- **Export JSON:** Click **Export JSON** in the Subjects panel to download a `flashcards-backup.json` snapshot of your entire deck.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the local Next.js dev server with Turbopack (`http://localhost:3000`) |
| `npm run build` | Builds the production bundle |
| `npm run start` | Runs the production server after building |
| `npm run lint` | Runs Next.js ESLint checks |

---

## Project Structure

```text
├── data/
│   └── flashcards.json          # Local JSON database (auto-created if missing)
├── src/
│   ├── app/
│   │   ├── add/page.tsx         # Fast Add keyboard-first page (/add)
│   │   ├── api/
│   │   │   ├── cards/route.ts   # Card CRUD & review rating API
│   │   │   ├── store/route.ts   # Full store read API
│   │   │   └── subjects/route.ts# Subject CRUD API
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx             # Main Study & Manage entry
│   ├── components/
│   │   ├── FlashcardApp.tsx     # Main shell & state/API coordination
│   │   ├── ManageStudio.tsx     # Subjects/cards management & JSON export
│   │   └── StudyDeck.tsx        # Spaced-repetition study interface
│   ├── lib/
│   │   └── storage.ts           # JSON file read/write & SM-2 scheduler
│   └── types/
│       └── flashcard.ts         # TypeScript interfaces
├── package.json
└── README.md
```
