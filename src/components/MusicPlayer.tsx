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
  const orderRef = useRef<Track[]>(shuffle(PLAYLIST));
  const idxRef = useRef(0);
  const playedOverwriteRef = useRef(false);
  const startedRef = useRef(false);
  const lastInkingRef = useRef(0);
  const [current, setCurrent] = useState<Track | null>(null);
  const [showLabel, setShowLabel] = useState(false);
  const labelTimer = useRef<number | null>(null);

  function announce(track: Track) {
    setCurrent(track);
    setShowLabel(true);
    if (labelTimer.current) window.clearTimeout(labelTimer.current);
    labelTimer.current = window.setTimeout(() => setShowLabel(false), 5000);
  }

  function playTrack(track: Track) {
    const a = audioRef.current;
    if (!a) return;
    a.src = track.url;
    a.volume = 0.4;
    announce(track);
    a.play().catch(() => { /* autoplay blocked; will retry on user gesture */ });
  }

  function nextFromPlaylist() {
    const order = orderRef.current;
    idxRef.current = (idxRef.current + 1) % order.length;
    if (idxRef.current === 0) orderRef.current = shuffle(PLAYLIST);
    playTrack(orderRef.current[idxRef.current]);
  }

  // Start playback on first user gesture (autoplay policy).
  useEffect(() => {
    function start() {
      if (startedRef.current) return;
      startedRef.current = true;
      playTrack(orderRef.current[0]);
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    }
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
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
    </>
  );
}
