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

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothRef = useRef(0);
  const pulseRef = useRef(0);
  const pulseColorRef = useRef<string>("0,0,0");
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
      analyserRef.current = analyser;
      startLampLoop();
    } catch {
      /* CORS or unsupported — silently ignore */
    }
  }

  function startLampLoop() {
    if (rafRef.current) return; // already running
    let binsCache: Uint8Array<ArrayBuffer> | null = null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastFrame = 0;
    let paintedBeat = "";
    let paintedPulse = "";
    let paintedColor = "";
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

      pulseRef.current *= 0.88;
      if (pulseRef.current < 0.001) pulseRef.current = 0;
      const lamp = document.documentElement.style;
      const beat = next.toFixed(3);
      const pulse = pulseRef.current.toFixed(3);
      const color = pulseRef.current ? pulseColorRef.current : "";
      if (paintedBeat !== beat) lamp.setProperty("--beat", beat);
      if (paintedPulse !== pulse) lamp.setProperty("--pulse", pulse);
      if (paintedColor !== color) {
        if (color) lamp.setProperty("--pulse-color", color);
        else lamp.removeProperty("--pulse-color");
      }
      paintedBeat = beat;
      paintedPulse = pulse;
      paintedColor = color;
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
    startLampLoop();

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

    // Game events briefly light the cabinet marquee
    function onPulse(e: Event) {
      const ce = e as CustomEvent<{ intensity?: number; color?: string }>;
      const i = Math.max(0, Math.min(1, ce.detail?.intensity ?? 0.6));
      // Additive but capped — biggest event wins if they stack
      pulseRef.current = Math.max(pulseRef.current, i);
      if (ce.detail?.color) pulseColorRef.current = ce.detail.color;
    }
    window.addEventListener("jl:pulse", onPulse as EventListener);

    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      window.removeEventListener("pointerup", unlockAudio);
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      window.removeEventListener("jl:pulse", onPulse as EventListener);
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
