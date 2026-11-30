// Normalized crossword model used across the web app and the Cloudflare worker.
// Source-agnostic: a USA Today XML puzzle is parsed into this shape, and the
// grid/realtime layers only ever deal with this model.

export type Direction = "across" | "down";

export interface PuzzleCell {
  /** Uppercase solution letter, or null for a black (blocked) square. */
  solution: string | null;
  /** Clue number shown in the cell's corner, or null if none starts here. */
  number: number | null;
}

export interface PuzzleClue {
  number: number;
  direction: Direction;
  clue: string;
  answer: string;
  /** Cell indices (row-major: row * width + col) spanned by this word, in order. */
  cells: number[];
}

export interface Puzzle {
  /** Stable id, e.g. "usatoday-2026-11-27". */
  id: string;
  source: string;
  /** ISO date (YYYY-MM-DD) the puzzle was published. */
  date: string;
  title: string;
  author: string;
  editor: string;
  copyright: string;
  width: number;
  height: number;
  /** Row-major array of length width * height. */
  grid: PuzzleCell[];
  clues: PuzzleClue[];
}

/** Lightweight record for the calendar / library listing. */
export interface PuzzleSummary {
  id: string;
  source: string;
  date: string;
  title: string;
  author: string;
}
