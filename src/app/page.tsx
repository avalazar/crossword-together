import { connection } from "next/server";
import Landing from "@/components/Landing";
import {
  fetchUsaTodayPuzzle,
  isoMinusDays,
  todayIso,
} from "@/lib/crossword/fetchUsaToday";

export default async function Home() {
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

  return <Landing iso={iso} title={puzzle.title} author={puzzle.author} />;
}
