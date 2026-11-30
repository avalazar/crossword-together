import { parseUsaTodayXml } from "./parseUsaToday";
import type { Puzzle } from "./types";

export function feedUrlForIso(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `https://picayune.uclick.com/comics/usaon/data/usaon${y.slice(2)}${m}${d}-data.xml`;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isoMinusDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** Most recent `n` ISO dates, today first. */
export function recentIsoDates(n: number): string[] {
  const t = todayIso();
  return Array.from({ length: n }, (_, i) => isoMinusDays(t, i));
}

export async function fetchUsaTodayPuzzle(
  iso: string,
  revalidateSeconds = 3600,
): Promise<Puzzle | null> {
  const res = await fetch(feedUrlForIso(iso), {
    redirect: "follow",
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) return null;
  const xml = await res.text();
  try {
    return parseUsaTodayXml(xml, { date: iso });
  } catch {
    return null;
  }
}
