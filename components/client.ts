"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Action, Role, View } from "@/lib/types";

export type Session = { code: string; key: string };
export type Result = { gameId: string; fecha: number; lista: string; puestos: { name: string; score: number }[] };

export const storage = {
  get<T>(k: string): T | null {
    try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; }
  },
  set(k: string, v: unknown) {
    try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {}
  },
};

export async function send(code: string, as: Role, key: string | null, action: Action) {
  const res = await fetch(`/api/rooms/${code}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ as, key, action }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "No hay conexión, probá de nuevo");
  return body;
}

/** Estado de la sala en vivo. `skew` = reloj del servidor menos el de este dispositivo. */
export function useRoom(code: string | null, as: Role, key: string | null) {
  const [view, setView] = useState<View | null>(null);
  const [skew, setSkew] = useState(0);
  const [online, setOnline] = useState(false);
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    let es: EventSource | null = null;
    let fails = 0;
    let retry: ReturnType<typeof setTimeout>;
    let dead = false;
    setView(null);
    setGone(false);
    const open = () => {
      clearTimeout(retry);
      es?.close();
      es = new EventSource(`/api/rooms/${code}/events?as=${as}${key ? `&key=${key}` : ""}`);
      es.onmessage = (e) => {
        const next = JSON.parse(e.data) as View;
        fails = 0;
        setOnline(true);
        setSkew(next.now - Date.now());
        setView(next);
        if (next.closed) { dead = true; es?.close(); setGone(true); }
      };
      es.addEventListener("fuera", () => { dead = true; es?.close(); setGone(true); });
      es.onerror = () => {
        setOnline(false);
        if (dead || es?.readyState !== EventSource.CLOSED) return;
        if (++fails >= 4) { dead = true; setGone(true); return; }
        retry = setTimeout(open, 1000 * fails);
      };
    };
    // Los celulares cortan la conexión al bloquear la pantalla: al volver, reconectamos.
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (!dead && (Date.now() - hiddenAt > 3000 || es?.readyState !== EventSource.OPEN)) open();
    };
    document.addEventListener("visibilitychange", onVis);
    open();
    return () => {
      dead = true;
      clearTimeout(retry);
      es?.close();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [code, as, key]);

  const act = useCallback(async (action: Action) => {
    if (!code) return false;
    setError(null);
    try { await send(code, as, key, action); return true; }
    catch (e) { setError((e as Error).message); return false; }
  }, [code, as, key]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  return { view, skew, online, gone, error, act };
}

/** Mantiene la pantalla encendida mientras se juega. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const get = () => {
      if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    };
    get();
    document.addEventListener("visibilitychange", get);
    return () => { document.removeEventListener("visibilitychange", get); lock?.release().catch(() => {}); };
  }, []);
}

/** Segundos que quedan para responder. */
export function useCountdown(at: number | null, skew: number, total = 5000) {
  const [left, setLeft] = useState(total);
  useEffect(() => {
    if (at == null) return;
    const tick = () => setLeft(Math.min(total, Math.max(0, at + total - (Date.now() + skew))));
    tick();
    const t = setInterval(tick, 100);
    return () => clearInterval(t);
  }, [at, skew, total]);
  return Math.ceil(left / 1000);
}

const noop = () => () => {};
/** false en el servidor y al hidratar; true después. Para leer localStorage sin desajustes. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

let ctx: AudioContext | null = null;
/** Llamar dentro de un toque: habilita el sonido del pulsador en este dispositivo. */
export function unlockBeep() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch {}
}
function beep() {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "square";
  o.frequency.value = 196;
  g.gain.setValueAtTime(0.18, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.45);
}
export function useBuzzSound(view: View | null, enabled: boolean) {
  const last = useRef<number | null>(null);
  const at = view?.buzz?.at ?? null;
  useEffect(() => {
    if (at && at !== last.current && view?.status === "buzzed" && enabled) beep();
    last.current = at;
  }, [at, enabled, view?.status]);
}
