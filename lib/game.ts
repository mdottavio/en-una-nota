import type { Action, Player, Role, Room, SongList, View } from "./types.ts";

export const ANSWER_MS = 5000;
export const MAX_PLAYERS = 20;
const COLORS = 8;

export class GameError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

export type Actor = { role: Role; playerId?: string };

export function shuffle(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickList(lists: SongList[], not?: string): string {
  const options = lists.filter((l) => l.id !== not);
  return options[Math.floor(Math.random() * options.length)].id;
}

/** Elige la lista y, al azar, el tema que se usa para probar el sonido. */
function setList(r: Room, lists: SongList[], id: string) {
  r.listId = id;
  r.testing = false;
  r.testIdx = Math.floor(Math.random() * lists.find((l) => l.id === id)!.temas.length);
}

/** "Hasta el final": la prueba de sonido y el tema salteado suenan enteros. */
export const FULL_MS = 15 * 60 * 1000;

function addPlayer(r: Room, rawName: unknown): Player {
  const name = String(rawName ?? "").trim().replace(/\s+/g, " ").slice(0, 16);
  need(name, "Escribí tu nombre", 400);
  need(r.players.length < MAX_PLAYERS, "La partida está llena");
  need(!r.players.some((p) => p.name.toLowerCase() === name.toLowerCase()), "Ese nombre ya está en uso");
  const used = r.players.map((p) => p.color);
  const free = Array.from({ length: COLORS }, (_, i) => i).find((c) => !used.includes(c));
  const player = {
    id: crypto.randomUUID().slice(0, 8), key: crypto.randomUUID(), name,
    color: free ?? r.players.length % COLORS, score: 0, conn: null,
  };
  r.players.push(player);
  return player;
}

export function newRoom(code: string, hostKey: string, lists: SongList[]): Room {
  const r: Room = {
    code, hostKey, v: 1, gameId: crypto.randomUUID(), phase: "lobby", listId: "", testIdx: 0, testing: false,
    players: [], order: [], idx: 0, status: "idle", playId: 0, clipMs: 1000, offset: 0, buzz: null,
    winnerId: null, misses: [], sound: "host", tvConn: null, playerError: false, closed: false,
  };
  setList(r, lists, pickList(lists));
  return r;
}

function need(cond: unknown, message: string, status?: number): asserts cond {
  if (!cond) throw new GameError(message, status);
}

function resetRound(r: Room) {
  Object.assign(r, { status: "idle", offset: 0, buzz: null, winnerId: null, misses: [], playerError: false });
}

const HOST_ONLY = new Set<Action["type"]>([
  "list", "start", "test", "stopTest", "play", "offset", "judge", "reveal", "next", "finish", "again", "close", "kick", "sound",
]);

/** Aplica una acción sobre la sala (la modifica). Tira GameError si no corresponde. */
export function apply(r: Room, a: Action, who: Actor, lists: SongList[], now = Date.now()) {
  need(!r.closed, "La partida ya se cerró", 410);
  if (HOST_ONLY.has(a.type)) need(who.role === "host", "Sólo puede hacerlo quien creó la partida", 403);

  switch (a.type) {
    case "join":
      return addPlayer(r, a.name);
    case "leave":
    case "kick": {
      const id = a.type === "kick" ? a.playerId : who.playerId;
      r.players = r.players.filter((p) => p.id !== id);
      if (r.buzz?.playerId === id && r.status === "buzzed") { r.buzz = null; r.status = "idle"; }
      return;
    }
    case "buzz": {
      need(who.playerId, "No estás en la partida", 403);
      need(r.phase === "playing" && r.status === "open" && a.playId === r.playId, "Llegaste tarde");
      r.status = "buzzed";
      r.buzz = { playerId: who.playerId, at: now };
      return;
    }
    case "list": {
      need(r.phase === "lobby", "La partida ya empezó");
      if (a.listId) {
        need(lists.some((l) => l.id === a.listId), "No existe esa lista", 400);
        setList(r, lists, a.listId);
      } else setList(r, lists, pickList(lists, r.listId));
      return;
    }
    case "start": {
      need(r.phase === "lobby", "La partida ya empezó");
      need(r.players.length > 0, "Todavía no se conectó nadie");
      r.order = shuffle(lists.find((l) => l.id === r.listId)!.temas.length).filter((i) => i !== r.testIdx);
      r.idx = 0;
      r.gameId = crypto.randomUUID();
      r.players.forEach((p) => (p.score = 0));
      r.phase = "playing";
      r.testing = false;
      resetRound(r);
      return;
    }
    case "test": {
      need(r.phase === "lobby", "La partida ya empezó");
      r.playId++;
      r.clipMs = FULL_MS;
      r.testing = true;
      return;
    }
    case "stopTest":
      r.testing = false;
      return;
    case "play": {
      need(r.phase === "playing", "La partida no empezó");
      need(r.status !== "buzzed", "Alguien pulsó: primero decí si acertó");
      r.playId++;
      r.clipMs = Math.min(30000, Math.max(500, Number(a.clipMs) || 1000));
      r.playerError = false;
      if (r.status !== "revealed") { r.status = "open"; r.buzz = null; }
      return;
    }
    case "offset": {
      need(r.phase === "playing" && r.status !== "buzzed", "Ahora no se puede");
      r.offset = Math.min(60, Math.max(0, r.offset + (Number(a.delta) || 0)));
      return;
    }
    case "judge": {
      need(r.status === "buzzed" && r.buzz, "Nadie pulsó");
      const p = r.players.find((x) => x.id === r.buzz!.playerId);
      if (a.ok) {
        if (p) p.score++;
        r.winnerId = r.buzz.playerId;
        r.status = "revealed";
      } else {
        if (p) p.score--;
        r.misses.push(r.buzz.playerId);
        r.buzz = null;
        r.status = "idle";
      }
      return;
    }
    case "reveal": {
      need(r.phase === "playing" && (r.status === "idle" || r.status === "open"), "Ahora no se puede");
      r.status = "revealed";
      r.winnerId = null;
      // Al saltear, el tema suena entero (y en la tele se ve el video).
      r.playId++;
      r.clipMs = FULL_MS;
      r.offset = 0;
      return;
    }
    case "next": {
      need(r.phase === "playing" && r.status === "revealed", "Primero resolvé esta canción");
      if (r.idx + 1 >= r.order.length) r.phase = "finished";
      else { r.idx++; resetRound(r); }
      return;
    }
    case "finish": {
      need(r.phase === "playing", "No hay partida en curso");
      r.phase = "finished";
      return;
    }
    case "again": {
      need(r.phase === "finished", "La partida sigue en curso");
      r.phase = "lobby";
      setList(r, lists, pickList(lists, r.listId));
      r.players.forEach((p) => (p.score = 0));
      resetRound(r);
      return;
    }
    case "close":
      r.closed = true;
      return;
    case "sound": {
      need(a.to === "host" || a.to === "tv", "Opción inválida", 400);
      need(a.to !== "tv" || r.tvConn, "No hay ninguna tele conectada");
      r.sound = a.to;
      r.testing = false;
      return;
    }
    case "playerError": {
      need(who.role === r.sound, "No sos el parlante", 403);
      if (a.idx === r.idx && r.phase === "playing") r.playerError = true;
      return;
    }
    default:
      throw new GameError("Acción desconocida", 400);
  }
}

/** Lo que puede ver cada pantalla. Nunca incluye claves, ni la respuesta antes de tiempo. */
export function view(r: Room, who: Actor, lists: SongList[]): View {
  const meta = lists.map((l) => ({ id: l.id, nombre: l.nombre, total: l.temas.length }));
  const list = lists.find((l) => l.id === r.listId)!;
  const song = r.phase === "playing" ? list.temas[r.order[r.idx]] : null;
  const testSong = r.phase === "lobby" ? list.temas[r.testIdx ?? 0] : null;
  const canSee = r.status === "revealed" || (r.status === "buzzed" && who.role === "host");
  return {
    code: r.code, v: r.v, now: Date.now(), gameId: r.gameId, phase: r.phase,
    list: meta.find((l) => l.id === r.listId)!, lists: who.role === "host" ? meta : [],
    players: r.players.map(({ id, name, color, score, conn }) => ({ id, name, color, score, online: !!conn })),
    idx: r.idx, total: r.order.length, testing: !!r.testing, status: r.status, playId: r.playId, clipMs: r.clipMs, offset: r.offset, buzz: r.buzz,
    winnerId: r.winnerId, misses: r.misses, sound: r.sound, tvOn: !!r.tvConn, playerError: r.playerError,
    closed: r.closed, me: who.playerId ?? null,
    song: song && canSee ? { titulo: song.titulo, artista: song.artista } : null,
    videos: who.role !== r.sound ? null : song ? song.videos : testSong ? testSong.videos : null,
  };
}
