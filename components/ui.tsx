"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { PublicPlayer } from "@/lib/types";

export function Board({ players, onKick, showScore = true, highlight }: {
  players: PublicPlayer[]; onKick?: (p: PublicPlayer) => void; showScore?: boolean; highlight?: string | null;
}) {
  const sorted = showScore ? [...players].sort((a, b) => b.score - a.score) : players;
  return (
    <ul className="board">
      {sorted.map((p) => (
        <li key={p.id} className={`${p.online ? "" : "off"} ${highlight === p.id ? "hl" : ""}`}>
          <span className={`dot c${p.color}`} />
          <span className="name">{p.name}{!p.online && <small> sin conexión</small>}</span>
          {showScore && <b>{p.score}</b>}
          {onKick && <button className="kick" onClick={() => onKick(p)} aria-label={`Sacar a ${p.name}`}>Sacar</button>}
        </li>
      ))}
    </ul>
  );
}

/** Puestos con empates: 1, 1, 3… */
export function Podium({ players }: { players: { name: string; score: number }[] }) {
  const s = [...players].sort((a, b) => b.score - a.score);
  const top = s[0]?.score ?? 0;
  const winners = s.filter((p) => p.score === top && top > 0).map((p) => p.name);
  return (
    <div className="podium">
      <h1>{winners.length === 0 ? "Nadie sumó puntos" : winners.length === 1 ? `Ganó ${winners[0]}` : `Empate: ${winners.join(" y ")}`}</h1>
      <ol>
        {s.map((p, i) => (
          <li key={i}>
            <span className="pos">{s.findIndex((x) => x.score === p.score) + 1}</span>
            <span className="name">{p.name}</span>
            <b>{p.score}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function JoinCode({ code }: { code: string }) {
  const [qr, setQr] = useState<{ svg: string; host: string } | null>(null);
  useEffect(() => {
    QRCode.toString(`${location.origin}/j/${code}`, { type: "svg", margin: 1, color: { dark: "#0e1b3a", light: "#ffffff" } })
      .then((svg) => setQr({ svg, host: location.host }));
  }, [code]);
  return (
    <div className="joincode">
      <div className="qr" role="img" aria-label="Código QR para entrar" dangerouslySetInnerHTML={{ __html: qr?.svg ?? "" }} />
      <div>
        <p>Escaneá el código o entrá a <b>{qr?.host ?? "…"}</b> con</p>
        <strong className="code">{code}</strong>
      </div>
    </div>
  );
}

export const Toast = ({ text }: { text: string | null }) => (text ? <div className="toast" role="alert">{text}</div> : null);

export const Offline = ({ show }: { show: boolean }) => (show ? <div className="offline" role="status">Reconectando…</div> : null);
