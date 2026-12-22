"use client";
import { useState } from "react";
import type { Action, View } from "@/lib/types";

export function Buzzer({ view, online, act }: {
  view: View; online: boolean; act: (a: Action) => Promise<boolean>;
}) {
  const [pressed, setPressed] = useState<string | null>(null);
  const round = `${view.gameId}:${view.playId}`;
  const mine = view.status === "buzzed" && view.buzz?.playerId === view.me;
  const can = view.status === "open" && online && pressed !== round;
  const buzz = () => {
    if (!can) return;
    setPressed(round);
    navigator.vibrate?.(60);
    void act({ type: "buzz", playId: view.playId }).then((ok) => { if (!ok) setPressed(null); });
  };
  return (
    <button className={`buzzer ${can ? "live" : ""} ${pressed === round || mine ? "down" : ""}`}
      aria-disabled={!can} aria-label="Pulsador" onPointerDown={buzz} onClick={buzz}><span /></button>
  );
}
