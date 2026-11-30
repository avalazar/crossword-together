import type { Direction, Puzzle, PuzzleClue } from "./types";

// Pure, UI-agnostic helpers for navigating a puzzle grid. The React layer and
// (later) the realtime layer both build on these so behavior stays consistent.

export interface PuzzleIndex {
  puzzle: Puzzle;
  width: number;
  height: number;
  /** clue array-index covering each cell in the across / down direction, or -1. */
  cellAcross: Int32Array;
  cellDown: Int32Array;
}

export function buildIndex(puzzle: Puzzle): PuzzleIndex {
  const size = puzzle.width * puzzle.height;
  const cellAcross = new Int32Array(size).fill(-1);
  const cellDown = new Int32Array(size).fill(-1);
  puzzle.clues.forEach((clue, ci) => {
    const target = clue.direction === "across" ? cellAcross : cellDown;
    for (const cell of clue.cells) target[cell] = ci;
  });
  return { puzzle, width: puzzle.width, height: puzzle.height, cellAcross, cellDown };
}

export function isBlack(puzzle: Puzzle, cell: number): boolean {
  return puzzle.grid[cell]?.solution === null;
}

export function rowOf(idx: PuzzleIndex, cell: number): number {
  return Math.floor(cell / idx.width);
}
export function colOf(idx: PuzzleIndex, cell: number): number {
  return cell % idx.width;
}

/** The clue (array index) at a cell for a direction, or -1 if none. */
export function clueAt(idx: PuzzleIndex, cell: number, dir: Direction): number {
  return dir === "across" ? idx.cellAcross[cell] : idx.cellDown[cell];
}

/** Does this cell participate in a word in the given direction? */
export function hasDir(idx: PuzzleIndex, cell: number, dir: Direction): boolean {
  return clueAt(idx, cell, dir) !== -1;
}

/** Cells of the word currently highlighted (the clue through `cell` in `dir`). */
export function wordCells(idx: PuzzleIndex, cell: number, dir: Direction): number[] {
  const ci = clueAt(idx, cell, dir);
  if (ci === -1) return [cell];
  return idx.puzzle.clues[ci].cells;
}

export function clueOf(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
): PuzzleClue | null {
  const ci = clueAt(idx, cell, dir);
  return ci === -1 ? null : idx.puzzle.clues[ci];
}

/** First non-black cell in reading order (top-left-ish). */
export function firstOpenCell(idx: PuzzleIndex): number {
  for (let i = 0; i < idx.puzzle.grid.length; i++) {
    if (!isBlack(idx.puzzle, i)) return i;
  }
  return 0;
}

/**
 * Choose a sensible direction for a cell: keep `preferred` if the cell has a
 * word that way, otherwise use the other direction.
 */
export function directionFor(
  idx: PuzzleIndex,
  cell: number,
  preferred: Direction,
): Direction {
  if (hasDir(idx, cell, preferred)) return preferred;
  const other: Direction = preferred === "across" ? "down" : "across";
  return hasDir(idx, cell, other) ? other : preferred;
}

/** Step one cell along a direction, staying in-bounds; returns -1 if off-grid. */
function step(idx: PuzzleIndex, cell: number, dir: Direction, delta: 1 | -1): number {
  const row = rowOf(idx, cell);
  const col = colOf(idx, cell);
  if (dir === "across") {
    const nc = col + delta;
    return nc < 0 || nc >= idx.width ? -1 : row * idx.width + nc;
  }
  const nr = row + delta;
  return nr < 0 || nr >= idx.height ? -1 : nr * idx.width + col;
}

/** Next non-black cell along `dir` from `cell`, or the same cell if none. */
export function nextCellInLine(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
  delta: 1 | -1,
): number {
  let c = step(idx, cell, dir, delta);
  while (c !== -1) {
    if (!isBlack(idx.puzzle, c)) return c;
    c = step(idx, c, dir, delta);
  }
  return cell;
}

/** Next cell for typing: advance within the current word; stop at its end. */
export function advanceInWord(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
): number {
  const cells = wordCells(idx, cell, dir);
  const pos = cells.indexOf(cell);
  if (pos === -1 || pos === cells.length - 1) return cell;
  return cells[pos + 1];
}

export function retreatInWord(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
): number {
  const cells = wordCells(idx, cell, dir);
  const pos = cells.indexOf(cell);
  if (pos <= 0) return cell;
  return cells[pos - 1];
}

/**
 * Next empty cell within the current word (for skip-filled typing behavior),
 * or the plain next cell if the word is full.
 */
export function nextEmptyInWord(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
  fill: Record<number, string>,
): number {
  const cells = wordCells(idx, cell, dir);
  const pos = cells.indexOf(cell);
  for (let i = pos + 1; i < cells.length; i++) {
    if (!fill[cells[i]]) return cells[i];
  }
  return advanceInWord(idx, cell, dir);
}

/** Move to the next (or previous) clue in reading order, wrapping directions. */
export function moveClue(
  idx: PuzzleIndex,
  cell: number,
  dir: Direction,
  delta: 1 | -1,
): { cell: number; dir: Direction } {
  const ci = clueAt(idx, cell, dir);
  const order = cluesInReadingOrder(idx);
  const pos = order.findIndex((c) => c.ci === ci);
  if (pos === -1) return { cell, dir };
  const nextPos = (pos + delta + order.length) % order.length;
  const next = order[nextPos];
  return { cell: next.firstCell, dir: next.dir };
}

interface OrderedClue {
  ci: number;
  dir: Direction;
  number: number;
  firstCell: number;
}

/** Across clues first (by number), then down clues (by number). */
export function cluesInReadingOrder(idx: PuzzleIndex): OrderedClue[] {
  const list: OrderedClue[] = idx.puzzle.clues.map((c, ci) => ({
    ci,
    dir: c.direction,
    number: c.number,
    firstCell: c.cells[0],
  }));
  return list.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir === "across" ? -1 : 1;
    return a.number - b.number;
  });
}
