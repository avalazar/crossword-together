import { notFound } from "next/navigation";
import PlayRoom from "@/components/PlayRoom";
import {
  fetchUsaTodayPuzzle,
  todayIso,
} from "@/lib/crossword/fetchUsaToday";

export default async function PlayPage({
  params,
}: {
  params: Promise<{ date: string; room: string }>;
}) {
  const { date, room } = await params;
  const iso = date === "today" ? todayIso() : date;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) notFound();
  if (!/^[a-z0-9-]{1,32}$/i.test(room)) notFound();

  const puzzle = await fetchUsaTodayPuzzle(iso);
  if (!puzzle) notFound();

  // Room id namespaces by puzzle date so the same code on different days is a
  // different shared game.
  return <PlayRoom puzzle={puzzle} roomId={`${iso}_${room}`} />;
}
