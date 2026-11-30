import type { Direction } from "./types";

// Wire protocol shared by the browser client and the Cloudflare worker room.

export interface RoomPlayer {
  id: string;
  name: string;
  colorIndex: number;
  /** Current cursor cell, or -1 if unknown. */
  cell: number;
  dir: Direction;
  online: boolean;
}

export type ClientMessage =
  | { type: "cell"; cell: number; value: string } // value "" clears
  | { type: "cells"; cells: CellEdit[] } // batch (e.g. reveal)
  | { type: "presence"; cell: number; dir: Direction }
  | { type: "rename"; name: string }
  | { type: "goto"; date: string; room: string }; // play another together

export type ServerMessage =
  | {
      type: "init";
      fill: Record<number, string>;
      players: RoomPlayer[];
      you: string;
    }
  | { type: "cell"; cell: number; value: string }
  | { type: "cells"; cells: CellEdit[] }
  | { type: "players"; players: RoomPlayer[] }
  | { type: "goto"; date: string; room: string }; // everyone moves to a new room

export interface CellEdit {
  cell: number;
  value: string;
}

/** Per-connection state stored on each WebSocket (survives hibernation). */
export interface ConnState {
  playerId: string;
  name: string;
  colorIndex: number;
  cell: number;
  dir: Direction;
}
