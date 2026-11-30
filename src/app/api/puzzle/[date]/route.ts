import { NextResponse } from "next/server";
import { fetchUsaTodayPuzzle, todayIso } from "@/lib/crossword/fetchUsaToday";

// Dev/local data source: fetch + parse a USA Today puzzle server-side (avoids
// browser CORS / mixed-content issues with the uclick feed). In production the
// Cloudflare worker serves pre-fetched puzzles from its library; this route is
// a convenient fallback and powers local development.

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ date: string }> },
) {
  const { date } = await params;
  const iso = date === "today" ? todayIso() : date;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  const puzzle = await fetchUsaTodayPuzzle(iso);
  if (!puzzle) {
    return NextResponse.json({ error: `No puzzle for ${iso}` }, { status: 404 });
  }
  return NextResponse.json(puzzle, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
