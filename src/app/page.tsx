import { connection } from "next/server";
import Crossword from "@/components/Crossword";
import {
  fetchUsaTodayPuzzle,
  isoMinusDays,
  todayIso,
} from "@/lib/crossword/fetchUsaToday";

export default async function Home() {
  // "Today" is per-request, so render dynamically (Next 16 cacheComponents).
  await connection();

  // Today's puzzle may not be posted yet; fall back a day or two.
  let iso = todayIso();
  let puzzle = await fetchUsaTodayPuzzle(iso);
  for (let back = 1; !puzzle && back <= 2; back++) {
    iso = isoMinusDays(todayIso(), back);
    puzzle = await fetchUsaTodayPuzzle(iso);
  }

  if (!puzzle) {
    return (
      <main style={{ padding: 24 }}>
        Couldn’t load a USA Today puzzle right now. Try again shortly.
      </main>
    );
  }

  return <Crossword key={puzzle.id} puzzle={puzzle} />;
}
