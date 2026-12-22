import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, GameError, newRoom, view } from "./game.ts";
import type { Action, SongList } from "./types.ts";

const LISTS: SongList[] = ["a", "b"].map((id) => ({
  id, nombre: id, temas: [1, 2, 3].map((n) => ({ titulo: `T${id}${n}`, artista: "X", videos: ["v" + n] })),
}));

function setup() {
  const r = newRoom("ABCD", "h", LISTS);
  const host = (a: Action) => apply(r, a, { role: "host" }, LISTS);
  const ana = apply(r, { type: "join", name: "Ana" }, { role: "player" }, LISTS)!;
  const beto = apply(r, { type: "join", name: "Beto" }, { role: "player" }, LISTS)!;
  const buzz = (id: string, playId = r.playId) =>
    apply(r, { type: "buzz", playId }, { role: "player", playerId: id }, LISTS);
  return { r, host, ana, beto, buzz };
}

test("partida completa: errar, repetir, acertar, saltear, terminar", () => {
  const { r, host, ana, beto, buzz } = setup();
  host({ type: "start" });
  assert.throws(() => buzz(ana.id), GameError, "no se puede pulsar antes de que suene");
  host({ type: "play", clipMs: 1000 });
  buzz(ana.id);
  assert.throws(() => buzz(beto.id), /tarde/);
  assert.throws(() => host({ type: "play", clipMs: 1000 }), GameError);
  host({ type: "judge", ok: false });
  assert.equal(r.status, "idle");
  host({ type: "play", clipMs: 2000 });
  assert.throws(() => buzz(beto.id, 1), /tarde/, "pulsada de una reproducción vieja");
  buzz(beto.id);
  host({ type: "judge", ok: true });
  assert.deepEqual(r.players.map((p) => p.score), [-1, 1]);
  assert.throws(() => host({ type: "judge", ok: true }), GameError, "no suma dos veces");
  host({ type: "next" });
  host({ type: "reveal" });
  host({ type: "next" });
  assert.equal(r.phase, "finished");
  host({ type: "again" });
  assert.equal(r.phase, "lobby");
  assert.equal(r.players[1].score, 0);
});

test("la respuesta sólo la ve quien corresponde", () => {
  const { r, host, ana, buzz } = setup();
  host({ type: "start" });
  host({ type: "play", clipMs: 1000 });
  const p = { role: "player" as const, playerId: ana.id };
  assert.equal(view(r, { role: "host" }, LISTS).song, null);
  buzz(ana.id);
  assert.ok(view(r, { role: "host" }, LISTS).song);
  assert.equal(view(r, { role: "tv" }, LISTS).song, null);
  assert.equal(view(r, p, LISTS).song, null);
  assert.equal(view(r, p, LISTS).videos, null);
  assert.ok(!JSON.stringify(view(r, p, LISTS)).includes(ana.key));
  host({ type: "judge", ok: true });
  assert.ok(view(r, p, LISTS).song);
});

test("permisos y nombres", () => {
  const { r, ana } = setup();
  assert.throws(() => apply(r, { type: "start" }, { role: "player", playerId: ana.id }, LISTS), /creó/);
  assert.throws(() => apply(r, { type: "join", name: " ana " }, { role: "player" }, LISTS), /en uso/);
});

test("la prueba de sonido usa un tema de la lista que después no se juega", () => {
  const { r, host } = setup();
  const list = LISTS.find((l) => l.id === r.listId)!;
  const test = list.temas[r.testIdx];
  assert.deepEqual(view(r, { role: "host" }, LISTS).videos, test.videos, "suena en el parlante elegido");
  r.sound = "tv";
  r.tvConn = "x";
  assert.equal(view(r, { role: "host" }, LISTS).videos, null, "con tele, no suena en el celular");
  assert.deepEqual(view(r, { role: "tv" }, LISTS).videos, test.videos);
  assert.equal(view(r, { role: "tv" }, LISTS).song, null, "sin mostrar el título");
  const before = r.playId;
  host({ type: "test" });
  assert.equal(r.playId, before + 1);
  assert.ok(r.testing && r.clipMs >= 10 * 60 * 1000, "suena el tema entero");
  host({ type: "stopTest" });
  assert.equal(r.testing, false);
  host({ type: "test" });
  host({ type: "start" });
  assert.equal(r.order.length, list.temas.length - 1);
  assert.ok(!r.order.includes(r.testIdx));
  assert.throws(() => host({ type: "test" }), /empezó/);
});

test("al saltear, el tema suena entero", () => {
  const { r, host } = setup();
  host({ type: "start" });
  host({ type: "offset", delta: 4 });
  const before = r.playId;
  host({ type: "reveal" });
  assert.equal(r.playId, before + 1, "manda a sonar");
  assert.ok(r.clipMs >= 10 * 60 * 1000);
  assert.equal(r.offset, 0, "desde el principio");
  assert.ok(view(r, { role: "tv" }, LISTS).song, "la tele muestra el tema");
});
