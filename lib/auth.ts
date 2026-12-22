import { GameError, type Actor } from "./game";
import type { Room } from "./types";

export function identify(room: Room, as: string | null, key: string | null): Actor {
  if (as === "tv") return { role: "tv" };
  if (as === "host") {
    if (key !== room.hostKey) throw new GameError("No sos quien creó esta partida", 403);
    return { role: "host" };
  }
  const p = key ? room.players.find((x) => x.key === key) : undefined;
  if (!p) throw new GameError("No estás en esta partida", 403);
  return { role: "player", playerId: p.id };
}

export function fail(e: unknown) {
  if (e instanceof GameError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Algo falló, probá de nuevo" }, { status: 500 });
}
