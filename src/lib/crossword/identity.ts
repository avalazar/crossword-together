// Per-browser identity (no accounts yet). A stable playerId keeps the same
// color across reconnects; the display name is shown to the other player.
// Designed so real accounts can replace this later.

const ID_KEY = "cw-player-id";
const NAME_KEY = "cw-name";
const SOLVED_KEY = "cw-solved";

export function getOrCreatePlayerId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function getStoredName(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
}

export function storeName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

/** ISO dates (YYYY-MM-DD) whose puzzle this browser has solved. */
export function getSolvedDates(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? (arr as string[]) : []);
  } catch {
    return new Set();
  }
}

export function markSolved(iso: string): void {
  try {
    const dates = getSolvedDates();
    if (dates.has(iso)) return;
    dates.add(iso);
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...dates]));
  } catch {
    /* ignore */
  }
}

export function makeRoomCode(): string {
  // Short, URL-friendly, unguessable-enough for a private two-person room.
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return s;
}
