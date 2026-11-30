"use client";

import { useRouter } from "next/navigation";
import { makeRoomCode } from "@/lib/crossword/identity";
import Calendar from "./Calendar";
import styles from "./Landing.module.css";

export default function Landing({
  iso,
  title,
  author,
}: {
  iso: string;
  title: string;
  author: string;
}) {
  const router = useRouter();

  const start = () => {
    router.push(`/play/${iso}/${makeRoomCode()}`);
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <h1 className={styles.brand}>Crossword Together</h1>
        <p className={styles.tagline}>
          Solve the USA Today crossword in sync — you both see every letter as it
          lands, and each person&apos;s word lights up in their own color.
        </p>

        <div className={styles.today}>
          <div className={styles.todayLabel}>Today&apos;s puzzle</div>
          <div className={styles.todayTitle}>{title}</div>
          <div className={styles.todayMeta}>
            {author} · {iso}
          </div>
        </div>

        <button className={styles.primary} onClick={start}>
          Start a game →
        </button>
        <p className={styles.hint}>
          You&apos;ll get an invite link to send to whoever you&apos;re playing
          with.
        </p>

        <div className={styles.divider}>
          <span>or pick another day</span>
        </div>
        <Calendar />
      </div>
    </div>
  );
}
