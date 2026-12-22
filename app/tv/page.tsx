"use client";
import { useEffect, useRef, useState } from "react";
import { storage, unlockBeep, useBuzzSound, useCountdown, useMounted, useRoom, useWakeLock } from "@/components/client";
import { Speaker, type SpeakerHandle } from "@/components/Speaker";
import { Board, JoinCode, Offline, Podium } from "@/components/ui";

export default function TvPage() {
  const mounted = useMounted();
  const [code, setCode] = useState<string | null>(null);
  if (!mounted) return null;
  return code ? <Tv code={code} onOut={() => setCode(null)} /> : <Connect onConnect={setCode} />;
}

function Connect({ onConnect }: { onConnect: (c: string) => void }) {
  const [code, setCode] = useState(() => storage.get<string>("tele") ?? "");
  // El toque en "Conectar" también habilita el sonido en el navegador.
  return (
    <main className="page">
      <h1 className="logo">En una <span>nota</span></h1>
      <form className="card join" onSubmit={(e) => { e.preventDefault(); unlockBeep(); storage.set("tele", code); onConnect(code); }}>
        <label htmlFor="code">Código de la partida</label>
        <div className="row">
          <input id="code" autoFocus value={code} placeholder="ABCD" autoComplete="off" spellCheck={false}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} />
          <button className="btn" disabled={code.length !== 4}>Conectar tele</button>
        </div>
      </form>
      <p className="lead">La música y los puntos van a salir por esta pantalla.</p>
    </main>
  );
}

function Tv({ code, onOut }: { code: string; onOut: () => void }) {
  const { view, skew, online, gone, act } = useRoom(code, "tv", null);
  const speaker = useRef<SpeakerHandle>(null);
  const seen = useRef<number | null>(null);
  const secs = useCountdown(view?.status === "buzzed" ? view.buzz!.at : null, skew);
  const mine = view?.sound === "tv";
  useWakeLock();
  useBuzzSound(view, mine);

  useEffect(() => {
    if (!view) return;
    if (seen.current !== null && view.playId !== seen.current && mine && (view.phase === "lobby" || view.status === "open" || view.status === "revealed"))
      speaker.current?.play(view.clipMs, view.offset);
    seen.current = view.playId;
  }, [view, mine]);
  useEffect(() => { if (view?.status === "buzzed") speaker.current?.stop(); }, [view?.status]);
  useEffect(() => { if (view?.phase === "lobby" && !view.testing) speaker.current?.stop(); }, [view?.phase, view?.testing]);

  if (gone) return <main className="page"><h1>No hay partida con el código {code}</h1><button className="btn" onClick={onOut}>Poner otro código</button></main>;
  if (!view) return <main className="page"><p>Conectando…</p></main>;

  const { phase, status } = view;
  const buzzer = view.players.find((p) => p.id === view.buzz?.playerId);
  const winner = view.players.find((p) => p.id === view.winnerId);
  const missed = view.players.find((p) => p.id === view.misses.at(-1));

  return (
    <main className={`tv ${phase}`}>
      <Offline show={!online} />
      <section className="stage">
        {phase === "lobby" && <div className="listpick"><p>Vamos a jugar con</p><h1>{view.list.nombre}</h1></div>}
        {phase === "playing" && (
          <div className="tvstatus">
            <p>{view.list.nombre}, tema {view.idx + 1} de {view.total}</p>
            <h1>{status === "revealed" ? view.song?.titulo : status === "open" ? "¿Quién la sabe?" : missed ? `${missed.name} erró: −1` : "Atención…"}</h1>
            {status === "revealed" && <p className="artist">{view.song?.artista}. {winner ? `Punto para ${winner.name}` : "Nadie la sacó"}</p>}
          </div>
        )}
        {phase === "finished" && <Podium players={view.players} />}
        {phase === "lobby" && <JoinCode code={code} />}
        {phase !== "finished" && mine && (
          <Speaker ref={speaker} videos={view.videos ?? []} offset={view.offset}
            covered={phase === "playing" && status !== "revealed"}
            onFail={() => act({ type: "playerError", playId: view.playId, idx: view.idx })} />
        )}
      </section>
      {phase !== "finished" && (
        <aside>
          <h2>{phase === "lobby" ? `Conectados (${view.players.length})` : "Puntos"}</h2>
          <Board players={view.players} showScore={phase === "playing"} highlight={view.buzz?.playerId} />
          {phase === "playing" && <p className="note">Para sumarse: {code}</p>}
        </aside>
      )}
      {phase === "playing" && status === "buzzed" && (
        <div className={`takeover c${buzzer?.color ?? 0}`} role="alert">
          <h1>{buzzer?.name}</h1>
          <div className="count">{secs || "¡Tiempo!"}</div>
        </div>
      )}
    </main>
  );
}
