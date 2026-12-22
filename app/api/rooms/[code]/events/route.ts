import { fail, identify } from "@/lib/auth";
import { GameError, view, type Actor } from "@/lib/game";
import { LISTS } from "@/lib/lists";
import { getRoom, subscribe, updateRoom } from "@/lib/store";
import type { Room } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Marca (o desmarca) esta conexión como la activa de un jugador o de la tele. */
async function presence(code: string, who: Actor, conn: string, on: boolean) {
  if (who.role === "host") return;
  const skip = new Error("sin cambios");
  await updateRoom(code, (r) => {
    if (r.closed) throw skip;
    if (who.role === "tv") {
      if (!on && r.tvConn !== conn) throw skip;
      // Al conectarse una tele, el sonido pasa solo a la tele.
      if (on && !r.tvConn) { r.sound = "tv"; r.testing = false; }
      r.tvConn = on ? conn : null;
      if (!on) { r.sound = "host"; r.testing = false; }
      return;
    }
    const p = r.players.find((x) => x.id === who.playerId);
    if (!p || (!on && p.conn !== conn)) throw skip;
    p.conn = on ? conn : null;
  }).catch((e) => { if (e !== skip) console.error("presencia:", e.message); });
}

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const code = (await params).code.toUpperCase();
    const q = new URL(req.url).searchParams;
    const first = await getRoom(code);
    if (!first) throw new GameError("No existe esa partida", 404);
    const who = identify(first, q.get("as"), q.get("key"));

    const connId = crypto.randomUUID();
    const enc = new TextEncoder();
    let stop = (_gone: boolean) => {};

    const stream = new ReadableStream<Uint8Array>({
      async start(ctl) {
        let last = 0;
        let done = false;
        let unsub = () => {};
        const push = (s: string) => { if (!done) try { ctl.enqueue(enc.encode(s)); } catch { stop(true); } };
        const send = (r: Room) => {
          if (r.v <= last) return;
          last = r.v;
          const kicked = who.role === "player" && !r.players.some((p) => p.id === who.playerId);
          if (kicked) push(`event: fuera\ndata: {}\n\n`);
          else push(`data: ${JSON.stringify(view(r, who, LISTS))}\n\n`);
        };
        const beat = setInterval(() => push(`: ping\n\n`), 15000);
        // Antes del límite de la función cerramos prolijo; el navegador reconecta solo.
        const end = setTimeout(() => stop(false), 285000);
        stop = (gone) => {
          if (done) return;
          done = true;
          clearInterval(beat);
          clearTimeout(end);
          unsub();
          try { ctl.close(); } catch {}
          if (gone) void presence(code, who, connId, false);
        };
        req.signal.addEventListener("abort", () => stop(true));

        push("retry: 500\n\n");
        unsub = await subscribe(code, send);
        if (done) return unsub();
        const now = await getRoom(code);
        if (now) send(now);
        await presence(code, who, connId, true);
      },
      cancel() { stop(true); },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
