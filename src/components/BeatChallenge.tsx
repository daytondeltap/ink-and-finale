import { useEffect, useRef, useState } from "react";

const BEAT_MS = 600;
const HIT_WINDOW_MS = 165;
const BEATS = 4;

export function BeatChallenge({ onFinish }: { onFinish: (perfect: boolean) => void }) {
  const startTime = useRef<number | null>(null);
  const hits = useRef(0);
  const finished = useRef(false);
  const lane = useRef<HTMLDivElement>(null);
  const tapButton = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [hitCount, setHitCount] = useState(0);

  function finish(perfect: boolean) {
    if (finished.current) return;
    finished.current = true;
    onFinish(perfect);
  }

  useEffect(() => {
    if (!playing) return;
    tapButton.current?.focus();
    let frame = 0;
    function advance(now: number) {
      if (finished.current || startTime.current === null) return;
      const elapsed = now - startTime.current;
      const next = (hits.current + 1) * BEAT_MS;
      if (elapsed > next + HIT_WINDOW_MS) {
        finished.current = true;
        onFinish(false);
        return;
      }
      const distance = (next - elapsed) / BEAT_MS;
      lane.current?.style.setProperty("--beat-position", `${Math.max(0, Math.min(100, 50 + distance * 46))}%`);
      lane.current?.toggleAttribute("data-in-time", Math.abs(next - elapsed) <= HIT_WINDOW_MS);
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [playing, onFinish]);

  function tap() {
    if (startTime.current === null || finished.current) return;
    const elapsed = performance.now() - startTime.current;
    const expected = (hits.current + 1) * BEAT_MS;
    if (Math.abs(elapsed - expected) > HIT_WINDOW_MS) {
      finish(false);
      return;
    }
    hits.current += 1;
    setHitCount(hits.current);
    if (hits.current === BEATS) finish(true);
  }

  return (
    <div className="pixel-panel mx-auto w-full max-w-md rounded-md p-5">
      <h2 className="font-pixel text-base neon-text-pink">FRIDAY NIGHT PERFECT</h2>
      <p className="mt-3 font-display text-lg">Tap when the moving beat reaches the center</p>
      <div ref={lane} className="beat-lane my-5" aria-hidden="true">
        <span className="beat-target" />
        {playing && <span className="beat-note" />}
      </div>
      <p className="mb-4 font-display text-lg" aria-live="polite">{hitCount} / {BEATS} beats</p>
      <div className="flex flex-wrap gap-3">
        {playing ? (
          <button
            ref={tapButton}
            className="pixel-btn px-5 py-3"
            onClick={tap}
            onKeyDown={event => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                if (!event.repeat) tap();
              }
            }}
          >TAP BEAT</button>
        ) : (
          <button className="pixel-btn px-5 py-3" onClick={() => {
            startTime.current = performance.now();
            setPlaying(true);
          }}>START</button>
        )}
        <button className="pixel-btn px-4 py-3" onClick={() => finish(false)}>Skip</button>
      </div>
    </div>
  );
}
