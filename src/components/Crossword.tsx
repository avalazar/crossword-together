"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Direction, Puzzle } from "@/lib/crossword/types";
import {
  buildIndex,
  clueOf,
  directionFor,
  firstOpenCell,
  hasDir,
  isBlack,
  moveClue,
  nextCellInLine,
  nextEmptyInWord,
  retreatInWord,
  wordCells,
} from "@/lib/crossword/engine";
import { colorFor, type PlayerPresence } from "@/lib/crossword/players";
import styles from "./Crossword.module.css";

export interface CrosswordProps {
  puzzle: Puzzle;
  /** All players present (including the local one). Defaults to a single local player. */
  players?: PlayerPresence[];
  localPlayerId?: string;
  /** Shared fill, cell index -> letter. When omitted, state is kept locally. */
  fill?: Record<number, string>;
  onCellInput?: (cell: number, value: string) => void;
  onCellsInput?: (edits: { cell: number; value: string }[]) => void;
  onPresence?: (cell: number, dir: Direction) => void;
  /** Offer a "play another puzzle" action (e.g. after solving). */
  onPlayAnother?: () => void;
  /** Called with the puzzle date once the grid is fully & correctly filled. */
  onSolved?: (date: string) => void;
}

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function Crossword({
  puzzle,
  players: playersProp,
  localPlayerId = "local",
  fill: fillProp,
  onCellInput,
  onCellsInput,
  onPresence,
  onPlayAnother,
  onSolved,
}: CrosswordProps) {
  const idx = useMemo(() => buildIndex(puzzle), [puzzle]);

  // Fill: controlled via props when provided, else local.
  const [fillLocal, setFillLocal] = useState<Record<number, string>>({});
  const fill = fillProp ?? fillLocal;

  const setCellValue = useCallback(
    (cell: number, value: string) => {
      if (onCellInput) onCellInput(cell, value);
      else
        setFillLocal((f) => {
          const next = { ...f };
          if (value) next[cell] = value;
          else delete next[cell];
          return next;
        });
    },
    [onCellInput],
  );

  // Cursor + direction (local navigation state).
  const [cell, setCell] = useState<number>(() => firstOpenCell(idx));
  const [dir, setDir] = useState<Direction>(() =>
    directionFor(idx, firstOpenCell(idx), "across"),
  );

  // Note: this component is remounted via `key={puzzle.id}` when the puzzle
  // changes, so all state resets naturally through the initializers above.

  useEffect(() => {
    onPresence?.(cell, dir);
  }, [cell, dir, onPresence]);

  // Players for rendering (local-only fallback).
  const players: PlayerPresence[] = useMemo(() => {
    if (playersProp && playersProp.length) return playersProp;
    return [{ id: localPlayerId, name: "You", colorIndex: 0, cell, dir }];
  }, [playersProp, localPlayerId, cell, dir]);

  const localColor = colorFor(
    players.find((p) => p.id === localPlayerId)?.colorIndex ?? 0,
  );

  // Check / reveal state.
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  // Autocheck mode: when on, every incorrect letter is flagged live as it's
  // typed. Revealed cells are always correct, so they're never flagged.
  const [autocheck, setAutocheck] = useState(false);

  // Cells to render as wrong: the live mismatch set when autocheck is on,
  // plus any cells flagged by a one-shot Check.
  const wrongCells = useMemo(() => {
    if (!autocheck) return wrong;
    const s = new Set(wrong);
    for (let i = 0; i < puzzle.grid.length; i++) {
      const sol = puzzle.grid[i].solution;
      if (sol && fill[i] && fill[i] !== sol) s.add(i);
    }
    return s;
  }, [autocheck, wrong, fill, puzzle]);

  // Timer.
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  const isSolved = useMemo(() => {
    for (let i = 0; i < puzzle.grid.length; i++) {
      const sol = puzzle.grid[i].solution;
      if (sol === null) continue;
      if ((fill[i] ?? "") !== sol) return false;
    }
    return true;
  }, [fill, puzzle]);

  // The clock ticks only while started and unsolved; finishing freezes it.
  const timerActive = running && !isSolved;
  useEffect(() => {
    if (!timerActive) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerActive]);

  // Report the solve once per puzzle (the component remounts per puzzle via
  // key={puzzle.id}, re-arming this).
  const solvedNotified = useRef(false);
  useEffect(() => {
    if (isSolved && !solvedNotified.current) {
      solvedNotified.current = true;
      onSolved?.(puzzle.date);
    }
  }, [isSolved, onSolved, puzzle.date]);

  const ensureRunning = useCallback(() => {
    setRunning(true);
  }, []);

  // --- Navigation / input handlers ---

  const selectCell = useCallback(
    (target: number, preferDir?: Direction) => {
      if (isBlack(puzzle, target)) return;
      setCell(target);
      setDir((d) => directionFor(idx, target, preferDir ?? d));
    },
    [idx, puzzle],
  );

  const handleCellClick = useCallback(
    (target: number) => {
      if (isBlack(puzzle, target)) return;
      if (target === cell) {
        // toggle direction if the cell supports the other one
        const other: Direction = dir === "across" ? "down" : "across";
        if (hasDir(idx, target, other)) setDir(other);
      } else {
        selectCell(target);
      }
    },
    [cell, dir, idx, puzzle, selectCell],
  );

  const clearWrongAt = useCallback((c: number) => {
    setWrong((w) => {
      if (!w.has(c)) return w;
      const next = new Set(w);
      next.delete(c);
      return next;
    });
  }, []);

  const typeLetter = useCallback(
    (letter: string) => {
      ensureRunning();
      setCellValue(cell, letter.toUpperCase());
      clearWrongAt(cell);
      setCell((c) => nextEmptyInWord(idx, c, dir, fill));
    },
    [cell, dir, fill, idx, setCellValue, clearWrongAt, ensureRunning],
  );

  const backspace = useCallback(() => {
    if (fill[cell]) {
      setCellValue(cell, "");
      clearWrongAt(cell);
    } else {
      const prev = retreatInWord(idx, cell, dir);
      if (prev !== cell) {
        setCellValue(prev, "");
        clearWrongAt(prev);
        setCell(prev);
      }
    }
  }, [cell, dir, fill, idx, setCellValue, clearWrongAt]);

  // Letters arrive through the input's change event (below), which is the only
  // reliable source on Android soft keyboards. Keydown handles navigation and
  // editing keys, which fire consistently everywhere.
  const onInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const typed = e.currentTarget.value;
      // Keep the input empty so autocorrect/suggestions have nothing to latch
      // onto and each keystroke is handled on its own.
      e.currentTarget.value = "";
      const letters = typed.toUpperCase().match(/[A-Z]/g);
      if (letters) for (const ch of letters) typeLetter(ch);
    },
    [typeLetter],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const k = e.key;
      if (k === "Backspace") {
        e.preventDefault();
        backspace();
      } else if (k === "Delete") {
        e.preventDefault();
        setCellValue(cell, "");
        clearWrongAt(cell);
      } else if (k === " ") {
        e.preventDefault();
        const other: Direction = dir === "across" ? "down" : "across";
        if (hasDir(idx, cell, other)) setDir(other);
      } else if (k === "ArrowLeft") {
        e.preventDefault();
        if (dir !== "across") setDir(directionFor(idx, cell, "across"));
        else setCell(nextCellInLine(idx, cell, "across", -1));
      } else if (k === "ArrowRight") {
        e.preventDefault();
        if (dir !== "across") setDir(directionFor(idx, cell, "across"));
        else setCell(nextCellInLine(idx, cell, "across", 1));
      } else if (k === "ArrowUp") {
        e.preventDefault();
        if (dir !== "down") setDir(directionFor(idx, cell, "down"));
        else setCell(nextCellInLine(idx, cell, "down", -1));
      } else if (k === "ArrowDown") {
        e.preventDefault();
        if (dir !== "down") setDir(directionFor(idx, cell, "down"));
        else setCell(nextCellInLine(idx, cell, "down", 1));
      } else if (k === "Tab" || k === "Enter") {
        e.preventDefault();
        const mv = moveClue(idx, cell, dir, e.shiftKey ? -1 : 1);
        setCell(mv.cell);
        setDir(mv.dir);
      }
    },
    [backspace, cell, clearWrongAt, dir, idx, setCellValue],
  );

  // --- Check / reveal actions ---

  const checkCells = useCallback(
    (cells: number[]) => {
      setWrong((w) => {
        const next = new Set(w);
        for (const c of cells) {
          const v = fill[c];
          if (v && v !== puzzle.grid[c].solution) next.add(c);
        }
        return next;
      });
    },
    [fill, puzzle],
  );

  const revealCells = useCallback(
    (cells: number[]) => {
      const edits = cells
        .map((c) => ({ cell: c, value: puzzle.grid[c].solution ?? "" }))
        .filter((e) => e.value);
      if (onCellsInput) onCellsInput(edits);
      else for (const e of edits) setCellValue(e.cell, e.value);
      for (const e of edits) clearWrongAt(e.cell);
      setRevealed((r) => {
        const next = new Set(r);
        for (const e of edits) next.add(e.cell);
        return next;
      });
    },
    [puzzle, onCellsInput, setCellValue, clearWrongAt],
  );

  const allOpenCells = useMemo(
    () =>
      puzzle.grid.map((_, i) => i).filter((i) => !isBlack(puzzle, i)),
    [puzzle],
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  // --- Derived render data ---

  const currentWord = useMemo(
    () => new Set(wordCells(idx, cell, dir)),
    [idx, cell, dir],
  );
  const currentClue = clueOf(idx, cell, dir);

  // Clue cross-references: when the active clue mentions another clue by number
  // and direction (e.g. "21-Down", "see 3 Across"), highlight that clue in the
  // list. Keyed as `${direction}-${number}`.
  const referencedKeys = useMemo(() => {
    const set = new Set<string>();
    if (!currentClue) return set;
    const re = /(\d+)[-–\s]?(across|down)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(currentClue.clue)) !== null) {
      const num = parseInt(m[1], 10);
      const d = m[2].toLowerCase() === "across" ? "across" : "down";
      const key = `${d}-${num}`;
      // Don't flag the active clue itself.
      if (!(num === currentClue.number && d === currentClue.direction)) {
        set.add(key);
      }
    }
    return set;
  }, [currentClue]);

  // Other players' highlights: their current word (tint) and cursor cell, keyed
  // by cell index -> their color. Each player's word shows in their own color.
  const { otherWordColor, otherCursorColor } = useMemo(() => {
    const word: Record<number, number> = {};
    const cursor: Record<number, number> = {};
    for (const p of players) {
      if (p.id === localPlayerId || p.cell < 0) continue;
      for (const c of wordCells(idx, p.cell, p.dir)) {
        if (!(c in word)) word[c] = p.colorIndex;
      }
      cursor[p.cell] = p.colorIndex;
    }
    return { otherWordColor: word, otherCursorColor: cursor };
  }, [players, localPlayerId, idx]);

  // Map each cell -> highlight contributions from players.
  const across = puzzle.clues.filter((c) => c.direction === "across");
  const down = puzzle.clues.filter((c) => c.direction === "down");

  // A single hidden input is the keyboard target. Focusing it summons the
  // soft keyboard on touch devices; on desktop it captures typing directly.
  const inputRef = useRef<HTMLInputElement>(null);
  const focusInput = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    // Auto-focus for typing on devices with a real pointer (desktop), but not
    // on touch devices, where it would pop the on-screen keyboard on load.
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: fine)").matches
    ) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <h1>{puzzle.title || "USA Today Crossword"}</h1>
          <div className={styles.meta}>
            {puzzle.author} · {puzzle.date}
          </div>
        </div>
        <div className={styles.tools}>
          <div className={styles.players}>
            {players.map((p) => {
              const c = colorFor(p.colorIndex);
              return (
                <span
                  key={p.id}
                  className={styles.chip}
                  style={{ background: c.accent }}
                >
                  {p.name}
                </span>
              );
            })}
          </div>
          <div
            className={styles.timer}
            onClick={() => setRunning((r) => !r)}
            title={running ? "Pause" : "Start"}
            role="button"
          >
            {fmt(seconds)}
          </div>
          <div className={styles.menuWrap} ref={menuRef}>
            <button
              className={`${styles.btn} ${autocheck ? styles.btnActive : ""}`}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {autocheck ? "Check ✓" : "Check ▾"}
            </button>
            {menuOpen && (
              <div className={styles.menu}>
                <button
                  className={styles.menuToggle}
                  onClick={() => {
                    setAutocheck((a) => !a);
                    setMenuOpen(false);
                  }}
                >
                  <span>Autocheck errors</span>
                  <span
                    className={`${styles.toggleState} ${
                      autocheck ? styles.toggleOn : ""
                    }`}
                  >
                    {autocheck ? "On" : "Off"}
                  </span>
                </button>
                <div className={styles.menuSep} />
                <button
                  onClick={() => {
                    checkCells([cell]);
                    setMenuOpen(false);
                  }}
                >
                  Check square
                </button>
                <button
                  onClick={() => {
                    checkCells([...currentWord]);
                    setMenuOpen(false);
                  }}
                >
                  Check word
                </button>
                <button
                  onClick={() => {
                    checkCells(allOpenCells);
                    setMenuOpen(false);
                  }}
                >
                  Check puzzle
                </button>
                <div className={styles.menuSep} />
                <button
                  onClick={() => {
                    revealCells([cell]);
                    setMenuOpen(false);
                  }}
                >
                  Reveal square
                </button>
                <button
                  onClick={() => {
                    revealCells([...currentWord]);
                    setMenuOpen(false);
                  }}
                >
                  Reveal word
                </button>
                <button
                  onClick={() => {
                    revealCells(allOpenCells);
                    setMenuOpen(false);
                  }}
                >
                  Reveal puzzle
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {isSolved && (
        <div className={styles.banner}>
          <span>🎉 Solved in {fmt(seconds)}!</span>
          {onPlayAnother && (
            <button className={styles.bannerBtn} onClick={onPlayAnother}>
              Play another →
            </button>
          )}
        </div>
      )}

      <div className={styles.main}>
        <div className={styles.boardCol}>
          <div className={styles.clueBar}>
            <button
              className={styles.clueBarArrow}
              onClick={() => {
                const mv = moveClue(idx, cell, dir, -1);
                setCell(mv.cell);
                setDir(mv.dir);
              }}
              aria-label="Previous clue"
            >
              ‹
            </button>
            <span className={styles.clueBarNum}>
              {currentClue
                ? `${currentClue.number}${dir === "across" ? "A" : "D"}`
                : ""}
            </span>
            <span>{currentClue?.clue}</span>
            <button
              className={styles.clueBarArrow}
              style={{ marginLeft: "auto" }}
              onClick={() => {
                const mv = moveClue(idx, cell, dir, 1);
                setCell(mv.cell);
                setDir(mv.dir);
              }}
              aria-label="Next clue"
            >
              ›
            </button>
          </div>

          <div className={styles.gridOuter}>
            <input
              ref={inputRef}
              className={styles.hiddenInput}
              type="text"
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              tabIndex={-1}
              aria-label="Type crossword letters"
              onChange={onInputChange}
              onKeyDown={onKeyDown}
            />
            <div
              className={styles.grid}
              style={
                {
                  gridTemplateColumns: `repeat(${puzzle.width}, 1fr)`,
                  gridTemplateRows: `repeat(${puzzle.height}, 1fr)`,
                  ["--aspect" as string]: `${puzzle.width} / ${puzzle.height}`,
                  ["--cursor-color" as string]: localColor.accent,
                } as React.CSSProperties
              }
            >
              {puzzle.grid.map((gc, i) => {
                if (gc.solution === null) {
                  return (
                    <div
                      key={i}
                      className={`${styles.cell} ${styles.cellBlack}`}
                    />
                  );
                }
                const isLocalCursor = i === cell;
                const inLocalWord = currentWord.has(i);
                const otherWord = otherWordColor[i];
                const otherCur = otherCursorColor[i];

                // Background priority: local cursor > other cursor >
                // local word > other word. Each player's word tints in their hue.
                let bg = "var(--cell-bg)";
                if (otherWord !== undefined) bg = colorFor(otherWord).wordBg;
                if (inLocalWord) bg = localColor.wordBg;
                if (otherCur !== undefined) bg = colorFor(otherCur).cellBg;
                if (isLocalCursor) bg = localColor.cellBg;

                const classes = [styles.cell];
                if (isLocalCursor) classes.push(styles.cursorRing);
                if (wrongCells.has(i)) classes.push(styles.wrong);
                else if (revealed.has(i)) classes.push(styles.revealed);

                // Another player's cursor gets a ring in their color.
                const cellStyle: React.CSSProperties = { background: bg };
                if (!isLocalCursor && otherCur !== undefined) {
                  cellStyle.boxShadow = `inset 0 0 0 3px ${colorFor(otherCur).accent}`;
                }

                return (
                  <button
                    key={i}
                    className={classes.join(" ")}
                    style={cellStyle}
                    // Keep focus on the hidden input (don't let the button grab
                    // it) so the keyboard stays up on desktop.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      handleCellClick(i);
                      focusInput();
                    }}
                  >
                    {gc.number !== null && (
                      <span className={styles.cellNum}>{gc.number}</span>
                    )}
                    {fill[i] ?? ""}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={styles.cluesPanel}>
          <ClueList
            title="Across"
            clues={across}
            activeNumber={dir === "across" ? currentClue?.number : undefined}
            accent={localColor.accent}
            refKeys={referencedKeys}
            onPick={(firstCell) => selectCell(firstCell, "across")}
          />
          <ClueList
            title="Down"
            clues={down}
            activeNumber={dir === "down" ? currentClue?.number : undefined}
            accent={localColor.accent}
            refKeys={referencedKeys}
            onPick={(firstCell) => selectCell(firstCell, "down")}
          />
        </div>
      </div>
    </div>
  );
}

function ClueList({
  title,
  clues,
  activeNumber,
  accent,
  refKeys,
  onPick,
}: {
  title: string;
  clues: Puzzle["clues"];
  activeNumber?: number;
  accent: string;
  refKeys: Set<string>;
  onPick: (firstCell: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keep the active clue in view within its own scroll area (without scrolling
  // the whole page) whenever the selection changes.
  useEffect(() => {
    const el = activeRef.current;
    const container = scrollRef.current;
    if (!el || !container) return;
    const er = el.getBoundingClientRect();
    const cr = container.getBoundingClientRect();
    if (er.top < cr.top || er.bottom > cr.bottom) {
      container.scrollTop += er.top - cr.top - (cr.height - er.height) / 2;
    }
  }, [activeNumber]);

  return (
    <div className={styles.clueList}>
      <h2>{title}</h2>
      <div className={styles.clueScroll} ref={scrollRef}>
        {clues.map((c) => {
          const active = c.number === activeNumber;
          const isRef = refKeys.has(`${c.direction}-${c.number}`);
          return (
            <button
              key={`${c.direction}-${c.number}`}
              ref={active ? activeRef : undefined}
              className={`${styles.clueItem} ${active ? styles.clueActive : ""} ${
                isRef ? styles.clueRef : ""
              }`}
              style={
                active
                  ? ({ ["--cursor-color" as string]: accent } as React.CSSProperties)
                  : undefined
              }
              onClick={() => onPick(c.cells[0])}
            >
              <span className={styles.cnum}>{c.number}</span>
              <span>{c.clue}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
