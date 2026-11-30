import type { Direction } from "./types";

// A player's live presence: where their cursor is and which way they're facing.
// This is exactly the state that gets broadcast over the realtime channel.
export interface PlayerPresence {
  id: string;
  name: string;
  /** Index into PLAYER_PALETTE. */
  colorIndex: number;
  cell: number;
  dir: Direction;
}

export interface PlayerColor {
  name: string;
  /** Solid accent: cursor ring, name chip. */
  accent: string;
  /** Tint for the player's active cell. */
  cellBg: string;
  /** Lighter tint for the rest of the player's current word. */
  wordBg: string;
}

// Two clearly distinct, accessible hues (works in light theme). Index 0 is the
// first player to join a room, index 1 the second, etc.
export const PLAYER_PALETTE: PlayerColor[] = [
  { name: "Blue", accent: "#2563eb", cellBg: "#bfdbfe", wordBg: "#eff6ff" },
  { name: "Rose", accent: "#e11d48", cellBg: "#fecdd3", wordBg: "#fff1f2" },
  { name: "Emerald", accent: "#059669", cellBg: "#a7f3d0", wordBg: "#ecfdf5" },
  { name: "Amber", accent: "#d97706", cellBg: "#fde68a", wordBg: "#fffbeb" },
];

export function colorFor(colorIndex: number): PlayerColor {
  return PLAYER_PALETTE[colorIndex % PLAYER_PALETTE.length];
}
