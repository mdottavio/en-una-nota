"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { send, storage, useCountdown, useMounted, useRoom, useWakeLock } from "@/components/client";
import { Buzzer } from "@/components/Buzzer";
import { Board, Offline, Podium, Toast } from "@/components/ui";

export default function PlayerPage() {
  const code = String(useParams<{ code: string }>().code).toUpperCase();
  const mounted = useMounted();
  const [joined, setJoined] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  if (!mounted) return <main className="page"><p>Cargando…</p></main>;
  const key = left ? null : joined ?? storage.get<string>(`jugador:${code}`);
  if (key) return <Play code={code} playerKey={key} onOut={() => { storage.set(`jugador:${code}`, null); setJoined(null); setLeft(true); }} />;
  return <Join code={code} onJoin={(k) => { storage.set(`jugador:${code}`, k); setLeft(false); setJoined(k); }} />;
}

function Join({ code, onJoin }: { code: string; onJoin: (key: string) => void }) {
  const [name, setName] = useState(() => storage.get<string>("nombre") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <main className="page">
      <h1 className="logo">En una <span>nota</span></h1>
      <form className="card join" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const { key } = await send(code, "player", null, { type: "join", name });
          storage.set("nombre", name.trim());
          onJoin(key);
        } catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        <label htmlFor="name">Tu nombre para la partida {code}</label>
        <input id="name" value={name} maxLength={16} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button className="btn" disabled={busy || !name.trim()}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <Link className="textlink" href="/">Menú principal</Link>
    </main>
  );
}

function Play({ code, playerKey, onOut }: { code: string; playerKey: string; onOut: () => void }) {
  const { view, skew, online, gone, error, act } = useRoom(code, "player", playerKey);
  const secs = useCountdown(view?.status === "buzzed" ? view.buzz!.at : null, skew);
  useWakeLock();

  if (gone) return (
    <main className="page">
      <h1>Ya no estás en esta partida</h1>
      <p>La cerraron o te sacaron.</p>
      <button className="btn" onClick={onOut}>Entrar de nuevo</button>
      <Link className="textlink" href="/">Menú principal</Link>
    </main>
  );
  if (!view) return <main className="page"><p>Conectando…</p></main>;

  const me = view.players.find((p) => p.id === view.me);
  const buzzer = view.players.find((p) => p.id === view.buzz?.playerId);
  const winner = view.players.find((p) => p.id === view.winnerId);
  const mineBuzz = view.status === "buzzed" && buzzer?.id === view.me;

  if (view.phase === "lobby") return (
    <main className="page">
      <Offline show={!online} />
      <section className="listpick"><p>Vamos a jugar con</p><h1>{view.list.nombre}</h1></section>
      <p className="lead">{me?.name}, ya estás adentro. Esperá a que empiece la partida.</p>
      <section className="card"><h2>Conectados ({view.players.length})</h2><Board players={view.players} showScore={false} /></section>
      <button className="textlink" onClick={async () => { await act({ type: "leave" }); onOut(); }}>Salir de la partida</button>
    </main>
  );
  if (view.phase === "finished") return (
    <main className="page"><Offline show={!online} /><Podium players={view.players} /><p className="lead">Esperá: pueden arrancar otra lista.</p></main>
  );

  const text =
    mineBuzz ? "¡Respondé!"
    : view.status === "buzzed" ? `Responde ${buzzer?.name ?? "otro"}`
    : view.status === "revealed" ? (winner ? (winner.id === view.me ? "¡Punto para vos!" : `Punto para ${winner.name}`) : "Nadie la sacó")
    : view.status === "open" ? "¡Pulsá si la sabés!"
    : view.misses.length ? view.misses.at(-1) === view.me ? "Erraste: −1 punto" : "Erró. Va de nuevo…" : "Escuchá con atención";

  return (
    <main className={`page buzzpage ${mineBuzz ? "me" : ""}`}>
      <Offline show={!online} />
      <header className="bar"><span>{me?.name}</span><span>{me?.score ?? 0} {me?.score === 1 ? "punto" : "puntos"}</span></header>
      <div className="status" aria-live="polite">
        <h1>{text}</h1>
        {view.song && <p className="artist">{view.song.titulo}, {view.song.artista}</p>}
        {view.status === "buzzed" && <div className="count">{secs || "¡Tiempo!"}</div>}
      </div>
      <Buzzer view={view} online={online} act={act} />
      <p className="note">Tema {view.idx + 1} de {view.total}</p>
      <Toast text={error} />
    </main>
  );
}
