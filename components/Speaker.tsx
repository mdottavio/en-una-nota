"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

type YTPlayer = {
  mute(): void; unMute(): void; setVolume(n: number): void; playVideo(): void; pauseVideo(): void;
  seekTo(s: number, allow: boolean): void; loadVideoById(o: { videoId: string; startSeconds: number }): void;
  getPlayerState(): number; destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, opts: unknown) => YTPlayer };
declare global {
  interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void }
}

let api: Promise<YTApi> | null = null;
function loadApi() {
  return (api ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.append(s);
  }));
}

export type SpeakerHandle = { play(ms: number, offset: number): void; stop(): void };

/**
 * Parlante: reproduce un fragmento exacto de un video de YouTube.
 * Precarga cada tema en silencio para que al tocar play arranque sin demora,
 * y si un video no se puede embeber pasa solo al siguiente candidato.
 */
export function Speaker({ ref, videos, offset, covered, onFail }: {
  ref?: Ref<SpeakerHandle>; videos: string[]; offset: number; covered: boolean; onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const mode = useRef<"idle" | "prime" | "clip">("idle");
  const clip = useRef({ ms: 1000, offset: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const watchdog = useRef<ReturnType<typeof setTimeout>>(undefined);
  const videosRef = useRef(videos);
  const candidate = useRef(0);
  const failRef = useRef(onFail);
  const [ready, setReady] = useState(false);
  const [sounding, setSounding] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [peek, setPeek] = useState(false);
  useEffect(() => { failRef.current = onFail; });

  const halt = () => {
    clearTimeout(timer.current);
    clearTimeout(watchdog.current);
    mode.current = "idle";
    player.current?.pauseVideo();
    player.current?.seekTo(clip.current.offset, true);
    setSounding(false);
  };
  const load = () => {
    const videoId = videosRef.current[candidate.current];
    if (!videoId || !player.current) return;
    clearTimeout(timer.current);
    if (mode.current !== "clip") { mode.current = "prime"; player.current.mute(); }
    player.current.loadVideoById({ videoId, startSeconds: clip.current.offset });
  };
  const started = () => {
    clearTimeout(watchdog.current);
    clearTimeout(timer.current);
    setBlocked(false);
    setSounding(true);
    timer.current = setTimeout(halt, clip.current.ms);
  };

  useEffect(() => {
    let dead = false;
    const el = document.createElement("div");
    box.current!.append(el);
    loadApi().then((YT) => {
      if (dead) return;
      const p = new YT.Player(el, {
        width: "100%", height: "100%",
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: () => { if (!dead) { player.current = p; setReady(true); } },
          onStateChange: (e: { data: number }) => {
            if (e.data !== 1) return;
            if (mode.current === "prime") {
              clearTimeout(timer.current);
              timer.current = setTimeout(() => { if (mode.current === "prime") halt(); }, 250);
            } else if (mode.current === "clip") started();
          },
          onError: () => {
            candidate.current++;
            if (candidate.current < videosRef.current.length) load();
            else { halt(); failRef.current(); }
          },
        },
      });
    });
    const node = box.current!;
    return () => {
      dead = true;
      clearTimeout(timer.current);
      clearTimeout(watchdog.current);
      player.current?.destroy();
      player.current = null;
      node.replaceChildren();
    };
  }, []);

  const videoKey = videos.join();
  useEffect(() => {
    if (!ready) return;
    halt();
    videosRef.current = videos;
    candidate.current = 0;
    clip.current.offset = 0;
    setPeek(false);
    setBlocked(false);
    load();
  }, [videoKey, ready]);

  useEffect(() => {
    clip.current.offset = offset;
    if (ready && mode.current === "idle") player.current?.seekTo(offset, true);
  }, [offset, ready, videoKey]);

  useImperativeHandle(ref, () => ({
    play(ms, from) {
      const p = player.current;
      if (!p) return setBlocked(true);
      clearTimeout(timer.current);
      clearTimeout(watchdog.current);
      const already = p.getPlayerState() === 1;
      mode.current = "clip";
      clip.current = { ms, offset: from };
      p.unMute();
      p.setVolume(100);
      p.seekTo(from, true);
      p.playVideo();
      if (already) started();
      else watchdog.current = setTimeout(() => setBlocked(true), 5000);
    },
    stop: halt,
  }));

  const hidden = covered && !peek;
  return (
    <div className={`speaker ${sounding ? "sounding" : ""}`}>
      <div ref={box} className="yt" />
      {hidden && (
        <div className="cover" aria-hidden={!blocked}>
          <div className="disc"><i /></div>
          {blocked && (
            <div className="blocked">
              <p>El video no arrancó. Volvé a tocar play o destapalo y tocalo ahí.</p>
              <button className="btn small" onClick={() => setPeek(true)}>Destapar video</button>
            </div>
          )}
        </div>
      )}
      {!hidden && blocked && <p className="blocked-note">Tocá el video para habilitar el sonido.</p>}
    </div>
  );
}
