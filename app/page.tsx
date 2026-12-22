"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { storage, useMounted, type Result, type Session } from "@/components/client";
import { Toast } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const mounted = useMounted();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = mounted ? storage.get<Session>("anfitrion") : null;
  const results = mounted ? storage.get<Result[]>("resultados") ?? [] : [];

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      if (!res.ok) throw new Error();
      storage.set("anfitrion", await res.json());
      router.push("/crear");
    } catch {
      setError("No se pudo crear la partida. Probá de nuevo.");
      setBusy(false);
    }
  }

  return (
    <main className="page home">
      <h1 className="logo">En una <span>nota</span></h1>
      <p className="lead">Suena un segundo de la canción. El primero que pulsa, responde.</p>

      {saved && <Link className="btn" href="/crear">Volver a mi partida {saved.code}</Link>}
      <button className={`btn ${saved ? "ghost" : ""}`} onClick={create} disabled={busy}>
        {busy ? "Creando…" : "Crear partida"}
      </button>

      <form className="card join" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) router.push(`/j/${code}`); }}>
        <label htmlFor="code">Entrar a una partida</label>
        <div className="row">
          <input id="code" value={code} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} />
          <button className="btn" disabled={code.length !== 4}>Entrar</button>
        </div>
      </form>

      <div className="links">
        <Link className="textlink" href="/como-jugar">Cómo jugar</Link>
        <Link className="textlink" href="/tv">Usar esta pantalla como tele</Link>
      </div>
      <div className="links extra">
        <a className="textlink" href="https://tv-games-zeta.vercel.app/" target="_blank" rel="noopener">Más juegos para la tele</a>
        <a className="textlink" href="https://github.com/mdottavio/en-una-nota" target="_blank" rel="noopener">Código en GitHub</a>
      </div>

      {results.length > 0 && (
        <section className="card">
          <h2>Resultados anteriores</h2>
          <Results results={results} />
        </section>
      )}
      <Toast text={error} />
    </main>
  );
}

function Results({ results }: { results: Result[] }) {
  return (
    <ul className="results">
      {results.slice(0, 10).map((r) => (
        <li key={r.gameId}>
          <b>{r.lista}</b> <time>{new Date(r.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}</time>
          <p>{r.puestos.map((p) => `${p.name} ${p.score}`).join(", ")}</p>
        </li>
      ))}
    </ul>
  );
}
