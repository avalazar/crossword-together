"use client";

import { useEffect, useState } from "react";
import type { Puzzle } from "@/lib/crossword/types";
import { useRoom } from "@/lib/crossword/useRoom";
import {
  getOrCreatePlayerId,
  getStoredName,
  storeName,
} from "@/lib/crossword/identity";
import { colorFor } from "@/lib/crossword/players";
import Crossword from "./Crossword";
import styles from "./PlayRoom.module.css";

export default function PlayRoom({
  puzzle,
  roomId,
}: {
  puzzle: Puzzle;
  roomId: string;
}) {
  // localStorage is client-only; read it after mount to avoid hydration
  // mismatch (server + first client render both produce {mounted:false}).
  const [state, setState] = useState<{ mounted: boolean; name: string | null }>({
    mounted: false,
    name: null,
  });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ mounted: true, name: getStoredName() });
  }, []);

  if (!state.mounted) return null;

  if (!state.name) {
    return (
      <NameGate
        onDone={(n) => {
          storeName(n);
          setState({ mounted: true, name: n });
        }}
      />
    );
  }

  return <RoomInner puzzle={puzzle} roomId={roomId} name={state.name} />;
}

function NameGate({ onDone }: { onDone: (name: string) => void }) {
  const [value, setValue] = useState("");
  const submit = () => {
    const n = value.trim();
    if (!n) return;
    onDone(n);
  };
  return (
    <div className={styles.gate}>
      <div className={styles.card}>
        <h1>What should we call you?</h1>
        <p>Your name shows up next to your cursor for whoever you&apos;re solving with.</p>
        <input
          className={styles.input}
          value={value}
          autoFocus
          maxLength={24}
          placeholder="e.g. Haley"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
        <button className={styles.primary} disabled={!value.trim()} onClick={submit}>
          Start solving
        </button>
      </div>
    </div>
  );
}

function RoomInner({
  puzzle,
  roomId,
  name,
}: {
  puzzle: Puzzle;
  roomId: string;
  name: string;
}) {
  const [playerId] = useState(getOrCreatePlayerId);
  const room = useRoom(roomId, playerId, name);
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      <div className={styles.bar}>
        <span className={styles.status}>
          <span
            className={`${styles.dot} ${room.connected ? "" : styles.dotOff}`}
          />
          {room.connected ? "Connected" : "Connecting…"}
        </span>
        {room.players.map((p) => (
          <span
            key={p.id}
            className={styles.status}
            style={{ opacity: p.online ? 1 : 0.45 }}
          >
            <span
              className={styles.dot}
              style={{ background: colorFor(p.colorIndex).accent }}
            />
            {p.name}
            {p.id === playerId ? " (you)" : ""}
          </span>
        ))}
        <span className={styles.spacer} />
        <div className={styles.invite}>
          <span className={styles.link}>{shareHref()}</span>
          <button className={styles.btn} onClick={copyLink}>
            {copied ? "Copied!" : "Copy invite link"}
          </button>
        </div>
      </div>

      <Crossword
        puzzle={puzzle}
        fill={room.fill}
        players={room.players}
        localPlayerId={playerId}
        onCellInput={room.sendCell}
        onCellsInput={room.sendCells}
        onPresence={room.sendPresence}
      />
    </>
  );
}

function shareHref(): string {
  if (typeof window === "undefined") return "";
  return window.location.href;
}
