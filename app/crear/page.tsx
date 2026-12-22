"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { storage, unlockBeep, useBuzzSound, useCountdown, useMounted, useRoom, useWakeLock, type Result, type Session } from "@/components/client";
import { FULL_MS } from "@/lib/game";
import { Speaker, type SpeakerHandle } from "@/components/Speaker";
import { Board, JoinCode, Offline, Podium, Toast } from "@/components/ui";

export default function HostPage() {
  const router = useRouter();
  const mounted = useMounted();
  const session = mounted ? storage.get<Session>("anfitrion") : null;
  useEffect(() => { if (mounted && !session) router.replace("/"); }, [mounted, session, router]);
  if (!session) return <main className="page"><p>Cargando…</p></main>;
  return <Host code={session.code} hostKey={session.key} />;
}

function Host({ code, hostKey }: { code: string; hostKey: string }) {
  const router = useRouter();
  const { view, skew, online, gone, error, act } = useRoom(code, "host", hostKey);
  const speaker = useRef<SpeakerHandle>(null);
  const [asking, setAsking] = useState(false);
  const secs = useCountdown(view?.status === "buzzed" ? view.buzz!.at : null, skew);
  useWakeLock();
  const mine = view?.sound === "host";
  useBuzzSound(view, mine);

  useEffect(() => { if (view?.status === "buzzed") speaker.current?.stop(); }, [view?.status]);
  useEffect(() => { if (view?.phase === "lobby" && !view.testing) speaker.current?.stop(); }, [view?.phase, view?.testing]);
  useEffect(() => { setAsking(false); }, [view?.phase]);

  // Guarda el resultado en este celular al terminar cada partida.
  useEffect(() => {
    if (view?.phase !== "finished") return;
    const all = storage.get<Result[]>("resultados") ?? [];
    if (all.some((r) => r.gameId === view.gameId) || !view.players.some((p) => p.score)) return;
    const puestos = view.players.map(({ name, score }) => ({ name, score })).sort((a, b) => b.score - a.score);
    storage.set("resultados", [{ gameId: view.gameId, fecha: Date.now(), lista: view.list.nombre, puestos }, ...all].slice(0, 50));
  }, [view]);

  useEffect(() => { if (gone) storage.set("anfitrion", null); }, [gone]);

  if (gone) return (
    <main className="page"><h1>Esta partida ya terminó</h1><Link className="btn" href="/">Menú principal</Link></main>
  );
  if (!view) return <main className="page"><p>Conectando…</p></main>;

  const play = async (ms: number) => {
    unlockBeep();
    if (mine) speaker.current?.play(ms, view.offset);
    if (!(await act({ type: "play", clipMs: ms })) && mine) speaker.current?.stop();
  };
  const menu = async () => { await act({ type: "close" }); storage.set("anfitrion", null); router.push("/"); };

  const { phase, status } = view;
  const buzzer = view.players.find((p) => p.id === view.buzz?.playerId);
  const winner = view.players.find((p) => p.id === view.winnerId);

  return (
    <main className={`page host ${phase}`}>
      <Offline show={!online} />
      <header className="bar">
        <span>Partida <b>{code}</b></span>
        {phase === "playing" && <span>Tema {view.idx + 1} de {view.total}</span>}
      </header>

      {phase === "lobby" && (
        <section className="listpick">
          <p>Vamos a jugar con</p>
          <h1>{view.list.nombre}</h1>
          <div className="row">
            <button className="btn small" onClick={() => act({ type: "list" })}>Sortear otra</button>
            <select aria-label="Elegir lista" value={view.list.id} onChange={(e) => act({ type: "list", listId: e.target.value })}>
              {view.lists.map((l) => <option key={l.id} value={l.id}>{l.nombre} ({l.total})</option>)}
            </select>
          </div>
        </section>
      )}
      {phase === "lobby" && <section className="card"><JoinCode code={code} /></section>}

      {phase === "playing" && status === "buzzed" && (
        <section className={`answer c${buzzer?.color ?? 0}`} aria-live="assertive">
          <p className="who">{buzzer?.name} responde</p>
          <div className={`count ${secs === 0 ? "zero" : ""}`}>{secs || "¡Tiempo!"}</div>
          <h1>{view.song?.titulo}</h1>
          <p className="artist">{view.song?.artista}</p>
          <div className="row">
            <button className="btn good" onClick={() => act({ type: "judge", ok: true })}>Acertó</button>
            <button className="btn bad" onClick={() => act({ type: "judge", ok: false })}>Erró</button>
          </div>
        </section>
      )}
      {phase === "playing" && status === "revealed" && (
        <section className="solved">
          <p>{winner ? `Punto para ${winner.name}` : "Nadie la sacó"}</p>
          <h1>{view.song?.titulo}</h1>
          <p className="artist">{view.song?.artista}</p>
        </section>
      )}

      {phase !== "finished" && mine && (
        <div className={`spk ${status === "buzzed" ? "tuck" : ""}`}>
          <Speaker ref={speaker} videos={view.videos ?? []} offset={view.offset}
            covered={phase === "playing" && status !== "revealed"}
            onFail={() => act({ type: "playerError", playId: view.playId, idx: view.idx })} />
        </div>
      )}

      {phase === "playing" && view.playerError && (
        <p className="warn">YouTube no deja reproducir este tema acá. Saltealo y seguí con el próximo.</p>
      )}

      {phase === "playing" && (status === "idle" || status === "open") && (
        <section className="controls">
          <p className="hint" aria-live="polite">
            {status === "open" ? "Esperando que alguien pulse"
              : view.misses.length ? `${view.players.find((p) => p.id === view.misses.at(-1))?.name ?? "Ese jugador"} erró y pierde un punto. Volvé a pasar el tema.`
              : "Avisá que arranca y dale play"}
          </p>
          <div className="plays">
            <button className="btn big" onClick={() => play(1000)}>▶ 1 seg</button>
            <button className="btn big" onClick={() => play(2000)}>▶ 2 seg</button>
            <button className="btn big" onClick={() => play(4000)}>▶ 4 seg</button>
          </div>
          <div className="row">
            <button className="btn small ghost" onClick={() => act({ type: "offset", delta: 2 })}>
              Empieza en silencio: adelantar 2 seg
            </button>
            {view.offset > 0 && <button className="btn small ghost" onClick={() => act({ type: "offset", delta: -view.offset })}>
              Desde el inicio (ahora {view.offset} seg)</button>}
          </div>
          <button className="btn ghost" onClick={() => { if (mine) speaker.current?.play(FULL_MS, 0); else speaker.current?.stop(); act({ type: "reveal" }); }}>Saltear y mostrar el tema</button>
        </section>
      )}
      {phase === "playing" && status === "revealed" && (
        <section className="controls">
          <button className="btn big" onClick={() => act({ type: "next" })}>
            {view.idx + 1 === view.total ? "Ver resultados" : "Próximo tema"}
          </button>
          <button className="btn ghost" onClick={() => play(30000)}>Escuchar un poco más</button>
        </section>
      )}

      {phase === "finished" && (
        <>
          <Podium players={view.players} />
          <button className="btn big" onClick={() => act({ type: "again" })}>Jugar otra lista</button>
          <button className="btn ghost" onClick={menu}>Menú principal</button>
        </>
      )}

      {phase === "lobby" && (
        <section className="card snd">
          <h2>Sonido</h2>
          <div className="row">
            {view.testing ? (
              <button className="btn small" onClick={() => { speaker.current?.stop(); act({ type: "stopTest" }); }}>Parar prueba</button>
            ) : (
              <button className="btn small" onClick={() => { unlockBeep(); if (mine) speaker.current?.play(FULL_MS, 0); act({ type: "test" }); }}>
                {mine ? "Probar sonido" : "Probar sonido en la tele"}
              </button>
            )}
            {view.tvOn ? (
              <button className="btn small ghost" onClick={() => act({ type: "sound", to: mine ? "tv" : "host" })}>
                {mine ? "Pasar el sonido a la tele" : "Pasar el sonido a este celular"}
              </button>
            ) : <p className="note">Suena en este celular. Para que suene en la tele, abrí <b>/tv</b> en su navegador y poné el código {code}. <Link href="/como-jugar#tele" target="_blank">Cómo conectar la tele</Link></p>}
          </div>
          <p className="note">{mine ? "" : "Tele conectada: la música sale por ahí. "}Suena un tema de la lista que después no entra en la partida.</p>
        </section>
      )}

      {phase !== "finished" && (
        <section className="card">
          <h2>{phase === "lobby" ? `Conectados (${view.players.length})` : "Puntos"}</h2>
          {view.players.length ? (
            <Board players={view.players} showScore={phase !== "lobby"} highlight={view.buzz?.playerId}
              onKick={phase === "lobby" ? (p) => act({ type: "kick", playerId: p.id }) : undefined} />
          ) : <p className="note">Todavía no entró nadie. Pasales el código.</p>}
        </section>
      )}

      {phase === "lobby" && (
        <>
          <button className="btn big" disabled={!view.players.length} onClick={() => { unlockBeep(); act({ type: "start" }); }}>
            Comenzar partida
          </button>
          <button className="btn ghost" onClick={menu}>Cerrar partida</button>
        </>
      )}
      {phase === "playing" && (asking ? (
        <section className="card">
          <p>¿Terminar ahora? Se muestran los puntos hasta acá.</p>
          <div className="row">
            <button className="btn small bad" onClick={() => act({ type: "finish" })}>Terminar</button>
            <button className="btn small ghost" onClick={() => setAsking(false)}>Seguir jugando</button>
          </div>
        </section>
      ) : <button className="textlink" onClick={() => setAsking(true)}>Terminar partida</button>)}
      <Toast text={error} />
    </main>
  );
}
