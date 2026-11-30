"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSolvedDates, makeRoomCode } from "@/lib/crossword/identity";
import styles from "./Calendar.module.css";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function Calendar({
  onPick: onPickIso,
}: {
  /** If given, called with the chosen ISO date instead of navigating. */
  onPick?: (iso: string) => void;
} = {}) {
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();

  const [view, setView] = useState({ y: todayY, m: todayM });
  const router = useRouter();

  // Solved dates live in localStorage (client-only); read after mount to avoid
  // a hydration mismatch. Crosses appear once mounted.
  const [solved, setSolved] = useState<Set<string>>(new Set());
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSolved(getSolvedDates());
  }, []);

  const firstWeekday = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();

  const atCurrentMonth = view.y === todayY && view.m === todayM;

  const prev = () =>
    setView((v) => (v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 }));
  const next = () =>
    setView((v) => (v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 }));

  const isFuture = (day: number) => {
    if (view.y > todayY) return true;
    if (view.y === todayY && view.m > todayM) return true;
    if (view.y === todayY && view.m === todayM && day > todayD) return true;
    return false;
  };

  const pick = (day: number) => {
    const iso = `${view.y}-${pad(view.m + 1)}-${pad(day)}`;
    if (onPickIso) onPickIso(iso);
    else router.push(`/play/${iso}/${makeRoomCode()}`);
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className={styles.cal}>
      <div className={styles.head}>
        <button className={styles.navBtn} onClick={prev} aria-label="Previous month">
          ‹
        </button>
        <span className={styles.monthLabel}>
          {MONTHS[view.m]} {view.y}
        </span>
        <button
          className={styles.navBtn}
          onClick={next}
          disabled={atCurrentMonth}
          aria-label="Next month"
        >
          ›
        </button>
      </div>
      <div className={styles.grid}>
        {DOW.map((d, i) => (
          <div key={i} className={styles.dow}>
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={i} className={styles.empty} />;
          const future = isFuture(day);
          const isToday =
            view.y === todayY && view.m === todayM && day === todayD;
          const iso = `${view.y}-${pad(view.m + 1)}-${pad(day)}`;
          const done = solved.has(iso);
          return (
            <button
              key={i}
              className={`${styles.day} ${future ? styles.disabled : ""} ${
                isToday ? styles.today : ""
              } ${done ? styles.done : ""}`}
              disabled={future}
              title={done ? "Solved — play again" : undefined}
              onClick={() => pick(day)}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
