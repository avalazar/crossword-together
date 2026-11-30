import { routePartykitRequest, Server, type Connection } from "partyserver";
import type {
  CellEdit,
  ClientMessage,
  ConnState,
  RoomPlayer,
  ServerMessage,
} from "../src/lib/crossword/protocol";

interface Env {
  CrosswordRoom: DurableObjectNamespace;
}

const MAX_COLORS = 4;

/**
 * One Durable Object instance per room. Holds the shared grid fill (persisted)
 * and derives the live player list from the connected WebSockets, so it is
 * hibernation-safe (per-connection state is stored on each socket).
 */
export class CrosswordRoom extends Server<Env> {
  static options = { hibernate: true };

  /** cell index -> letter. Loaded from storage on start. */
  private fill: Record<number, string> = {};
  private loaded = false;

  async onStart() {
    this.fill =
      (await this.ctx.storage.get<Record<number, string>>("fill")) ?? {};
    this.loaded = true;
  }

  private async ensureLoaded() {
    if (!this.loaded) await this.onStart();
  }

  /**
   * Lowest color index not in use by another currently-connected player, so
   * two players reliably get colors 0 and 1 (blue + rose). A player's other
   * tabs keep their color (matched by playerId).
   */
  private assignColor(playerId: string): number {
    const used = new Set<number>();
    for (const conn of this.getConnections()) {
      const s = (conn as Connection<ConnState>).state;
      if (s && s.playerId !== playerId) used.add(s.colorIndex);
    }
    let idx = 0;
    while (used.has(idx) && idx < MAX_COLORS - 1) idx++;
    return idx;
  }

  async onConnect(conn: Connection<ConnState>, ctx: { request: Request }) {
    await this.ensureLoaded();
    const url = new URL(ctx.request.url);
    const playerId =
      url.searchParams.get("playerId") || `anon-${conn.id.slice(0, 6)}`;
    const name = (url.searchParams.get("name") || "Player").slice(0, 24);
    const colorIndex = this.assignColor(playerId);

    conn.setState({ playerId, name, colorIndex, cell: -1, dir: "across" });

    const init: ServerMessage = {
      type: "init",
      fill: this.fill,
      players: this.buildPlayers(),
      you: playerId,
    };
    conn.send(JSON.stringify(init));
    this.broadcastPlayers();
  }

  async onMessage(conn: Connection<ConnState>, raw: string | ArrayBuffer) {
    await this.ensureLoaded();
    if (typeof raw !== "string") return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      case "cell": {
        this.applyEdit({ cell: msg.cell, value: msg.value });
        void this.ctx.storage.put("fill", this.fill);
        const out: ServerMessage = {
          type: "cell",
          cell: msg.cell,
          value: msg.value,
        };
        this.broadcast(JSON.stringify(out), [conn.id]);
        break;
      }
      case "cells": {
        for (const e of msg.cells) this.applyEdit(e);
        void this.ctx.storage.put("fill", this.fill);
        const out: ServerMessage = { type: "cells", cells: msg.cells };
        this.broadcast(JSON.stringify(out), [conn.id]);
        break;
      }
      case "presence": {
        const s = conn.state;
        if (s) conn.setState({ ...s, cell: msg.cell, dir: msg.dir });
        this.broadcastPlayers();
        break;
      }
      case "rename": {
        const s = conn.state;
        if (s) conn.setState({ ...s, name: msg.name.slice(0, 24) });
        this.broadcastPlayers();
        break;
      }
      case "goto": {
        // Move everyone in the room (the sender included) to a new puzzle room.
        const out: ServerMessage = {
          type: "goto",
          date: msg.date,
          room: msg.room,
        };
        this.broadcast(JSON.stringify(out));
        break;
      }
    }
  }

  async onClose() {
    // The closed connection is already gone from getConnections().
    this.broadcastPlayers();
  }

  private applyEdit(e: CellEdit) {
    if (e.value) this.fill[e.cell] = e.value;
    else delete this.fill[e.cell];
  }

  /** Merge all connections into one entry per player (online if any socket). */
  private buildPlayers(): RoomPlayer[] {
    const byPlayer = new Map<string, RoomPlayer>();
    for (const conn of this.getConnections()) {
      const s = (conn as Connection<ConnState>).state;
      if (!s) continue;
      const existing = byPlayer.get(s.playerId);
      if (existing) {
        existing.online = true;
        if (s.cell >= 0) {
          existing.cell = s.cell;
          existing.dir = s.dir;
        }
      } else {
        byPlayer.set(s.playerId, {
          id: s.playerId,
          name: s.name,
          colorIndex: s.colorIndex,
          cell: s.cell,
          dir: s.dir,
          online: true,
        });
      }
    }
    return [...byPlayer.values()].sort((a, b) => a.colorIndex - b.colorIndex);
  }

  private broadcastPlayers() {
    const msg: ServerMessage = { type: "players", players: this.buildPlayers() };
    this.broadcast(JSON.stringify(msg));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (
      (await routePartykitRequest(request, env)) ||
      new Response("Not found", { status: 404 })
    );
  },
};
