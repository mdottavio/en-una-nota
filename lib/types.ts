export type Song = { titulo: string; artista: string; videos: string[] };
export type SongList = { id: string; nombre: string; temas: Song[] };

/** idle: esperando play · open: se puede pulsar · buzzed: alguien pulsó · revealed: canción resuelta */
export type RoundStatus = "idle" | "open" | "buzzed" | "revealed";

export type Player = { id: string; key: string; name: string; color: number; score: number; conn: string | null };

export type Room = {
  code: string;
  v: number;
  hostKey: string;
  gameId: string;
  phase: "lobby" | "playing" | "finished";
  listId: string;
  players: Player[];
  order: number[];
  /** Tema de la lista para probar el sonido en la sala de espera; queda afuera de la partida. */
  testIdx: number;
  /** Está sonando la prueba de sonido. */
  testing: boolean;
  idx: number;
  status: RoundStatus;
  /** Crece en cada reproducción: es la señal para que suene el parlante elegido. */
  playId: number;
  clipMs: number;
  /** Segundos salteados al principio, para temas con intro en silencio. */
  offset: number;
  buzz: { playerId: string; at: number } | null;
  winnerId: string | null;
  misses: string[];
  sound: "host" | "tv";
  tvConn: string | null;
  playerError: boolean;
  closed: boolean;
};

export type Role = "host" | "player" | "tv";

export type PublicPlayer = { id: string; name: string; color: number; score: number; online: boolean };

export type View = {
  code: string;
  v: number;
  now: number;
  gameId: string;
  phase: Room["phase"];
  list: { id: string; nombre: string; total: number };
  lists: { id: string; nombre: string; total: number }[];
  players: PublicPlayer[];
  idx: number;
  /** Temas de esta partida (la lista sin el tema de prueba). */
  total: number;
  testing: boolean;
  status: RoundStatus;
  playId: number;
  clipMs: number;
  offset: number;
  buzz: Room["buzz"];
  winnerId: string | null;
  misses: string[];
  sound: Room["sound"];
  tvOn: boolean;
  playerError: boolean;
  closed: boolean;
  me: string | null;
  /** Sólo presente cuando quien mira puede ver la respuesta. */
  song: { titulo: string; artista: string } | null;
  /** Sólo para la pantalla que reproduce el sonido. */
  videos: string[] | null;
};

export type Action =
  | { type: "join"; name: string }
  | { type: "leave" }
  | { type: "buzz"; playId: number }
  | { type: "list"; listId?: string }
  | { type: "start" }
  | { type: "test" }
  | { type: "stopTest" }
  | { type: "play"; clipMs: number }
  | { type: "offset"; delta: number }
  | { type: "judge"; ok: boolean }
  | { type: "reveal" }
  | { type: "next" }
  | { type: "finish" }
  | { type: "again" }
  | { type: "close" }
  | { type: "kick"; playerId: string }
  | { type: "sound"; to: "host" | "tv" }
  | { type: "playerError"; playId: number; idx: number };
