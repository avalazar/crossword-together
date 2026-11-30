"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PartySocket } from "partysocket";
import type { Direction } from "./types";
import type {
  CellEdit,
  RoomPlayer,
  ServerMessage,
} from "./protocol";

const PARTY_HOST =
  process.env.NEXT_PUBLIC_PARTY_HOST || "127.0.0.1:8787";

function applyEdit(
  fill: Record<number, string>,
  cell: number,
  value: string,
): Record<number, string> {
  const next = { ...fill };
  if (value) next[cell] = value;
  else delete next[cell];
  return next;
}

export interface Room {
  fill: Record<number, string>;
  players: RoomPlayer[];
  connected: boolean;
  sendCell: (cell: number, value: string) => void;
  sendCells: (edits: CellEdit[]) => void;
  sendPresence: (cell: number, dir: Direction) => void;
  sendGoto: (date: string, room: string) => void;
}

export function useRoom(
  roomId: string,
  playerId: string,
  name: string,
  onGoto?: (date: string, room: string) => void,
): Room {
  const [fill, setFill] = useState<Record<number, string>>({});
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<PartySocket | null>(null);

  // Keep the latest onGoto in a ref so the socket effect doesn't resubscribe
  // when the callback identity changes.
  const onGotoRef = useRef(onGoto);
  onGotoRef.current = onGoto;

  useEffect(() => {
    const socket = new PartySocket({
      host: PARTY_HOST,
      party: "crossword-room", // kebab-case of the CrosswordRoom binding
      room: roomId,
      query: { playerId, name },
    });
    socketRef.current = socket;

    const onOpen = () => setConnected(true);
    const onClose = () => setConnected(false);
    const onMessage = (e: MessageEvent) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(e.data as string);
      } catch {
        return;
      }
      switch (msg.type) {
        case "init":
          setFill(msg.fill);
          setPlayers(msg.players);
          break;
        case "cell":
          setFill((f) => applyEdit(f, msg.cell, msg.value));
          break;
        case "cells":
          setFill((f) => {
            let next = f;
            for (const e of msg.cells) next = applyEdit(next, e.cell, e.value);
            return next;
          });
          break;
        case "players":
          setPlayers(msg.players);
          break;
        case "goto":
          onGotoRef.current?.(msg.date, msg.room);
          break;
      }
    };

    socket.addEventListener("open", onOpen);
    socket.addEventListener("close", onClose);
    socket.addEventListener("message", onMessage);

    return () => {
      socket.removeEventListener("open", onOpen);
      socket.removeEventListener("close", onClose);
      socket.removeEventListener("message", onMessage);
      socket.close();
    };
  }, [roomId, playerId, name]);

  const sendCell = useCallback((cell: number, value: string) => {
    setFill((f) => applyEdit(f, cell, value)); // optimistic
    socketRef.current?.send(JSON.stringify({ type: "cell", cell, value }));
  }, []);

  const sendCells = useCallback((edits: CellEdit[]) => {
    setFill((f) => {
      let next = f;
      for (const e of edits) next = applyEdit(next, e.cell, e.value);
      return next;
    });
    socketRef.current?.send(JSON.stringify({ type: "cells", cells: edits }));
  }, []);

  const sendPresence = useCallback((cell: number, dir: Direction) => {
    socketRef.current?.send(JSON.stringify({ type: "presence", cell, dir }));
  }, []);

  const sendGoto = useCallback((date: string, room: string) => {
    socketRef.current?.send(JSON.stringify({ type: "goto", date, room }));
  }, []);

  return {
    fill,
    players,
    connected,
    sendCell,
    sendCells,
    sendPresence,
    sendGoto,
  };
}
