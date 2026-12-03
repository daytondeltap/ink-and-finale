import { assetUrl } from "@/lib/asset-url";
import { useEffect, useRef, useState } from "react";

import bigShot from "@/assets/song-big-shot.mp3.asset.json";
import basics from "@/assets/song-basics-in-behavior.mp3.asset.json";
import getOut from "@/assets/song-get-out.mp3.asset.json";
import joinUs from "@/assets/song-join-us-for-a-bite.mp3.asset.json";
import playingGod from "@/assets/song-playing-god.mp3.asset.json";
import overwrite from "@/assets/song-overwrite.mp3.asset.json";
import sans from "@/assets/song-sans.mp3.asset.json";
import inkingMistake from "@/assets/song-inking-mistake.mp3.asset.json";
import tokyovaniaNitro from "@/assets/song-tokyovania-nitro.mp3.asset.json";

type Track = { name: string; url: string };

const PLAYLIST: Track[] = [
  { name: "BIG SHOT", url: bigShot.url },
  { name: "Basics in Behavior", url: basics.url },
  { name: "Get Out", url: getOut.url },
  { name: "Join Us for a Bite", url: joinUs.url },
  { name: "Playing God", url: playingGod.url },
  { name: "sans.", url: sans.url },
];

const OVERWRITE_TRACK: Track = { name: "Overwrite", url: overwrite.url };
const INKING_TRACK: Track = { name: "Inking Mistake", url: inkingMistake.url };
const NITRO_TRACK: Track = { name: "Tokyovania Nitro", url: tokyovaniaNitro.url };
const SPECIAL_NAMES = new Set([OVERWRITE_TRACK.name, INKING_TRACK.name, NITRO_TRACK.name]);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function MusicPlayer({
  ownsOverwrite,
  inkingTrigger = 0,
  inkingTrack,
}: {
  ownsOverwrite: boolean;
  inkingTrigger?: number;
  inkingTrack?: "inking" | "nitro";
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const orderRef = useRef<Track[]>([]);
  if (orderRef.current.length === 0) orderRef.current = shuffle(PLAYLIST);
  const idxRef = useRef(0);
  const playedOverwriteRef = useRef(false);
  const startedRef = useRef(false);
  const lastInkingRef = useRef(0);
  const pendingTrackRef = useRef<Track | null>(null);
  const queuedStartRef = useRef(false);
  const pausedByPlayer = useRef(false);
  const playAttempt = useRef(0);
  const [current, setCurrent] = useState<Track | null>(null);
  const [showLabel, setShowLabel] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const labelTimer = useRef<number | null>(null);

  // Beat-reactive vignette
  const vignetteRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothRef = useRef(0);
  const pulseRef = useRef(0);
  const pulseColorRef = useRef<string>("0,0,0");
  const ambientColorRef = useRef<string>("120,120,180");
  // Overall vignette amplitude — low when nothing's happening, spikes for major
  // events (combos, mythical abilities, jackpots), then decays back to baseline.
  const ampRef = useRef(0.18);
  const ampHoldUntilRef = useRef(0);


  function announce(track: Track) {
    setCurrent(track);
    setShowLabel(true);
    if (labelTimer.current) window.clearTimeout(labelTimer.current);
    labelTimer.current = window.setTimeout(() => setShowLabel(false), 5000);
  }

  function ensureAnalyser() {
    const a = audioRef.current;
    if (!a || audioCtxRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaElementSource(a);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.6;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      sourceRef.current = src;
      analyserRef.current = analyser;
      startVignetteLoop();
    } catch {
      /* CORS or unsupported — silently ignore */
    }
  }

  function startVignetteLoop() {
    if (rafRef.current) return; // already running
    const start = performance.now();
    let binsCache: Uint8Array<ArrayBuffer> | null = null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastFrame = 0;
    const tick = (time: number) => {
      rafRef.current = requestAnimationFrame(tick);
      if (time - lastFrame < 30 || reducedMotion.matches) return;
      lastFrame = time;
      // Bass energy (0..1) if analyser available (read via ref each frame so
      // the loop picks up the analyser once audio starts).
      let bass = 0;
      const analyser = analyserRef.current;
      if (analyser) {
        if (!binsCache || binsCache.length !== analyser.frequencyBinCount) {
          binsCache = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(binsCache);
        let sum = 0;
        const N = Math.min(8, binsCache.length);
        for (let i = 0; i < N; i++) sum += binsCache[i];
        bass = sum / N / 255;
      }
      // Smooth bass with quick attack, slow decay
      const prev = smoothRef.current;
      const next = bass > prev ? prev + (bass - prev) * 0.6 : prev + (bass - prev) * 0.12;
      smoothRef.current = next;

      // Smooth sinusoidal "breathing" (bob) ~ 6s cycle, cosine easing 0..1
      const t = (performance.now() - start) / 1000;
      const breath = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI * 2);

      // Game-event pulse — exponential decay toward 0 (~250ms half-life)
      pulseRef.current *= 0.92;
      if (pulseRef.current < 0.001) pulseRef.current = 0;

      // Amplitude — decays toward baseline unless in a "hold" window from a recent big event.
      const AMP_BASELINE = 0.18;
      const nowMs = performance.now();
      if (nowMs >= ampHoldUntilRef.current) {
        ampRef.current += (AMP_BASELINE - ampRef.current) * 0.025;
      }

      const el = vignetteRef.current;
      if (el) {
        el.style.setProperty("--beat", next.toFixed(3));
        el.style.setProperty("--breath", breath.toFixed(3));
      }
      // Pulse vars live on <html> so both overlay layers can read them.
      const root = document.documentElement;
      root.style.setProperty("--pulse", pulseRef.current.toFixed(3));
      root.style.setProperty("--pulse-color", pulseColorRef.current);
      root.style.setProperty("--amb-color", ambientColorRef.current);
      root.style.setProperty("--amp", ampRef.current.toFixed(3));

    };
    rafRef.current = requestAnimationFrame(tick);
  }



  function playTrack(track: Track) {
    const a = audioRef.current;
    if (!a) return;
    // Same-origin asset URLs (/__l5e/...) — no crossOrigin needed; setting it
    // would force a CORS-mode refetch and could block playback.
    a.src = assetUrl(track.url);
    a.volume = 0.4;
    pendingTrackRef.current = track;
    announce(track);
    if (pausedByPlayer.current) return;
    const attempt = ++playAttempt.current;
    a.play().then(() => {
      if (attempt !== playAttempt.current || pausedByPlayer.current) return;
      pendingTrackRef.current = null;
      setIsPlaying(true);
      ensureAnalyser();
      if (audioCtxRef.current?.state === "suspended") audioCtxRef.current.resume().catch(() => {});
    }).catch(() => {
      // Browser gesture policy can block the first attempt. Keep the exact
      // track queued and retry from the next click/key press.
      if (attempt === playAttempt.current) setIsPlaying(false);
    });
  }

  function resumeQueuedOrCurrent() {
    const a = audioRef.current;
    if (!a) return;
    if (pendingTrackRef.current) {
      playTrack(pendingTrackRef.current);
      return;
    }
    if (!a.src) {
      startedRef.current = true;
      playTrack(orderRef.current[idxRef.current]);
      return;
    }
    void a.play().then(() => {
      setIsPlaying(true);
      ensureAnalyser();
      if (audioCtxRef.current?.state === "suspended") audioCtxRef.current.resume().catch(() => {});
    }).catch(() => setIsPlaying(false));
  }

  function handlePlayPause() {
    const a = audioRef.current;
    if (!a) return;
    if (!a.paused && !a.ended) {
      pausedByPlayer.current = true;
      playAttempt.current += 1;
      a.pause();
      setIsPlaying(false);
      return;
    }
    pausedByPlayer.current = false;
    startedRef.current = true;
    resumeQueuedOrCurrent();
  }

  function nextFromPlaylist() {
    const order = orderRef.current;
    idxRef.current = (idxRef.current + 1) % order.length;
    if (idxRef.current === 0) orderRef.current = shuffle(PLAYLIST);
    playTrack(orderRef.current[idxRef.current]);
  }

  function prevFromPlaylist() {
    const order = orderRef.current;
    idxRef.current = (idxRef.current - 1 + order.length) % order.length;
    playTrack(orderRef.current[idxRef.current]);
  }

  function handleSkip() {
    if (!startedRef.current) startedRef.current = true;
    nextFromPlaylist();
  }

  function handleRewind() {
    const a = audioRef.current;
    if (!a) return;
    // If we're more than 3s into the track, restart it. Otherwise go to previous.
    if (a.currentTime > 3 || !startedRef.current) {
      if (!startedRef.current) {
        startedRef.current = true;
        playTrack(orderRef.current[idxRef.current]);
        return;
      }
      a.currentTime = 0;
      resumeQueuedOrCurrent();
    } else {
      prevFromPlaylist();
    }
  }

  // Start playback on first user gesture (autoplay policy).
  useEffect(() => {
    // Kick off the vignette loop immediately so breathing works even before
    // audio starts (analyser will attach later once playback begins).
    startVignetteLoop();

    function start() {
      if (startedRef.current) return;
      startedRef.current = true;
      playTrack(orderRef.current[0]);
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    }
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);

    function unlockAudio() {
      if (!startedRef.current || pausedByPlayer.current || !pendingTrackRef.current || queuedStartRef.current) return;
      queuedStartRef.current = true;
      window.setTimeout(() => {
        queuedStartRef.current = false;
        const a = audioRef.current;
        if (!a || pausedByPlayer.current || !pendingTrackRef.current || (!a.paused && !a.ended)) return;
        resumeQueuedOrCurrent();
      }, 0);
    }
    window.addEventListener("pointerup", unlockAudio);
    window.addEventListener("click", unlockAudio);
    window.addEventListener("keydown", unlockAudio);

    // Reactive-ambience: game events dispatch `jl:pulse` on window.
    // detail: { intensity: 0..1, color?: "r,g,b" }
    function onPulse(e: Event) {
      const ce = e as CustomEvent<{ intensity?: number; color?: string }>;
      const i = Math.max(0, Math.min(1, ce.detail?.intensity ?? 0.6));
      // Additive but capped — biggest event wins if they stack
      pulseRef.current = Math.max(pulseRef.current, i);
      if (ce.detail?.color) pulseColorRef.current = ce.detail.color;
    }
    window.addEventListener("jl:pulse", onPulse as EventListener);

    // Ambient color — set by ability activations, persists until changed.
    function onAmbient(e: Event) {
      const ce = e as CustomEvent<{ color?: string }>;
      if (ce.detail?.color) ambientColorRef.current = ce.detail.color;
    }
    window.addEventListener("jl:ambient", onAmbient as EventListener);

    // Intensity spike — { value: 0..1, holdMs?: number }. Boosts the vignette
    // amplitude for `holdMs` before decaying back to a low baseline.
    function onIntensity(e: Event) {
      const ce = e as CustomEvent<{ value?: number; holdMs?: number }>;
      const v = Math.max(0, Math.min(1, ce.detail?.value ?? 1));
      const hold = Math.max(0, ce.detail?.holdMs ?? 1200);
      ampRef.current = Math.max(ampRef.current, v);
      ampHoldUntilRef.current = Math.max(ampHoldUntilRef.current, performance.now() + hold);
    }
    window.addEventListener("jl:intensity", onIntensity as EventListener);

    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      window.removeEventListener("pointerup", unlockAudio);
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      window.removeEventListener("jl:pulse", onPulse as EventListener);
      window.removeEventListener("jl:ambient", onAmbient as EventListener);
      window.removeEventListener("jl:intensity", onIntensity as EventListener);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      if (labelTimer.current !== null) clearTimeout(labelTimer.current);
      playAttempt.current += 1;
      audioRef.current?.pause();
    };
  }, []);


  // When user buys Overwrite, interrupt with the Overwrite track once.
  useEffect(() => {
    if (!ownsOverwrite || playedOverwriteRef.current) return;
    playedOverwriteRef.current = true;
    if (!startedRef.current) startedRef.current = true;
    playTrack(OVERWRITE_TRACK);
  }, [ownsOverwrite]);

  // Inking Mistake one-shot interruption (50/50 between Inking Mistake / Tokyovania Nitro)
  useEffect(() => {
    if (!inkingTrigger || inkingTrigger === lastInkingRef.current) return;
    lastInkingRef.current = inkingTrigger;
    if (!startedRef.current) startedRef.current = true;
    playTrack(inkingTrack === "nitro" ? NITRO_TRACK : INKING_TRACK);
  }, [inkingTrigger, inkingTrack]);

  function handleEnded() {
    setIsPlaying(false);
    if (current && SPECIAL_NAMES.has(current.name)) {
      playTrack(orderRef.current[idxRef.current]);
      return;
    }
    nextFromPlaylist();
  }

  return (
    <>
      <audio ref={audioRef} onEnded={handleEnded} preload="auto" />

      {/* Reactive ambience vignette:
          - baseline "breathing" (smooth cosine, ~6s)
          - audio bass reactivity
          - game-event pulses (colored, decays exponentially) */}
      <div
        ref={vignetteRef}
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 9998,
          // Thicker ring that starts sooner, but doesn't crush all the way to pure black at the edges.
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 30%, rgba(0,0,0,0.5) 62%, rgba(0,0,0,0.85) 88%)",
          // +10% baseline opacity, stronger music reactivity.
          // Quiet by default (--amp ~0.18), swells for major events. Music
          // reactivity is also scaled by amp so idle moments stay calm.
          opacity:
            "calc(0.22 + var(--amp, 0.18) * 0.7 + var(--breath, 0) * 0.1 * var(--amp, 0.18) + var(--beat, 0) * 0.55 * var(--amp, 0.18))",
          transition: "opacity 200ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      />
      {/* Ambient colored vignette — tinted by last ability used, breathes with the music. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 9998,
          background:
            "radial-gradient(ellipse at center, rgba(var(--amb-color, 120,120,180), 0) 32%, rgba(var(--amb-color, 120,120,180), 0.55) 72%, rgba(var(--amb-color, 120,120,180), 0.9) 92%)",
          opacity:
            "calc(var(--amp, 0.18) * (0.35 + var(--breath, 0) * 0.25 + var(--beat, 0) * 0.55))",
          mixBlendMode: "screen",
          transition: "opacity 200ms cubic-bezier(0.4, 0, 0.2, 1), background 600ms linear",
        }}
      />
      {/* Colored pulse ring for game events (jackpot = gold, loss = red, etc.) */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 9999,
          background:
            "radial-gradient(ellipse at center, rgba(var(--pulse-color, 0,0,0), 0) 40%, rgba(var(--pulse-color, 0,0,0), 1) 95%)",
          opacity: "calc(var(--pulse, 0) * 1)",
          mixBlendMode: "screen",
          transition: "opacity 90ms linear",
        }}
      />



      <div
        className="music-label font-pixel"
        data-show={showLabel ? "true" : "false"}
      >
        {current ? <>♪ Playing: <span className="music-label-name">{current.name}</span></> : null}
      </div>

      {/* Skip / Rewind controls */}
      <div
        className="music-controls font-pixel"
        style={{
          position: "fixed",
          bottom: 12,
          right: 12,
          zIndex: 50,
          display: "flex",
          gap: 6,
        }}
      >
        <button
          type="button"
          onClick={handlePlayPause}
          aria-label={isPlaying ? "Pause music" : "Play music"}
          title={isPlaying ? "Pause music" : "Play music"}
          style={btnStyle}
        >
          {isPlaying ? "⏸" : "▶"}
        </button>
        <button
          type="button"
          onClick={handleRewind}
          aria-label="Rewind / Previous track"
          title="Rewind / Previous"
          style={btnStyle}
        >
          ⏮
        </button>
        <button
          type="button"
          onClick={handleSkip}
          aria-label="Skip to next track"
          title="Skip"
          style={btnStyle}
        >
          ⏭
        </button>
      </div>
    </>
  );
}

const btnStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(0,0,0,0.55)",
  color: "#fff",
  border: "2px solid rgba(255,255,255,0.35)",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 16,
  lineHeight: 1,
  imageRendering: "pixelated",
};
