import Redis from "ioredis";
import { GameError } from "./game";
import type { Room } from "./types";

const TTL = 60 * 60 * 8;
const key = (code: string) => `sala:${code}`;

type Listener = (room: Room) => void;
type Conn = { cmd: Redis; sub: Redis; listeners: Map<string, Set<Listener>> };
const g = globalThis as unknown as { __redis?: Conn };

function conn(): Conn {
  if (g.__redis) return g.__redis;
  const url = process.env.REDIS_URL ?? process.env.KV_URL;
  if (!url) throw new Error("Falta REDIS_URL");
  const listeners: Conn["listeners"] = new Map();
  const cmd = new Redis(url);
  const sub = new Redis(url);
  for (const c of [cmd, sub]) c.on("error", (e) => console.error("redis:", e.message));
  sub.on("message", (channel: string, msg: string) => {
    const set = listeners.get(channel);
    if (!set?.size) return;
    const room = JSON.parse(msg) as Room;
    set.forEach((fn) => fn(room));
  });
  return (g.__redis = { cmd, sub, listeners });
}

export async function getRoom(code: string): Promise<Room | null> {
  const s = await conn().cmd.get(key(code));
  return s ? (JSON.parse(s) as Room) : null;
}

export async function createRoom(room: Room): Promise<boolean> {
  return (await conn().cmd.set(key(room.code), JSON.stringify(room), "EX", TTL, "NX")) === "OK";
}

// Escribe sólo si nadie cambió la sala desde que la leímos: así el primer pulsador gana siempre.
const CAS = `if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]) return 1 end return 0`;

export async function updateRoom<T>(code: string, fn: (r: Room) => T): Promise<{ room: Room; result: T }> {
  const { cmd } = conn();
  for (let i = 0; i < 30; i++) {
    const before = await cmd.get(key(code));
    if (!before) throw new GameError("No existe esa partida", 404);
    const room = JSON.parse(before) as Room;
    const result = fn(room);
    room.v++;
    const after = JSON.stringify(room);
    if ((await cmd.eval(CAS, 1, key(code), before, after, TTL)) === 1) {
      await cmd.publish(key(code), after);
      return { room, result };
    }
    await new Promise((r) => setTimeout(r, Math.random() * 15));
  }
  throw new GameError("Mucho tráfico, probá de nuevo", 503);
}

export async function subscribe(code: string, fn: Listener): Promise<() => void> {
  const { sub, listeners } = conn();
  const ch = key(code);
  const set = listeners.get(ch) ?? new Set<Listener>();
  listeners.set(ch, set);
  set.add(fn);
  await sub.subscribe(ch);
  return () => {
    set.delete(fn);
    if (!set.size && listeners.get(ch) === set) {
      listeners.delete(ch);
      sub.unsubscribe(ch).catch(() => {});
    }
  };
}
