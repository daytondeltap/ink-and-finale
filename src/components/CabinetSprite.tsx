import type { CSSProperties } from "react";
import atlas from "@/assets/cabinet-atlas.png";
import {
  CABINET_COLUMNS,
  CABINET_ROWS,
  cabinetFrames,
  type CabinetFrame,
} from "@/lib/cabinet-frames";

export function CabinetSprite({ frame, className = "" }: {
  frame: CabinetFrame;
  className?: string;
}) {
  const index = cabinetFrames[frame];
  const column = index % CABINET_COLUMNS;
  const row = Math.floor(index / CABINET_COLUMNS);
  return (
    <span aria-hidden="true" className={`cabinet-sprite ${className}`}
      style={{
        backgroundImage: `url("${atlas}")`,
        backgroundSize: `${CABINET_COLUMNS * 100}% ${CABINET_ROWS * 100}%`,
        backgroundPosition: `${column / (CABINET_COLUMNS - 1) * 100}% ${row / (CABINET_ROWS - 1) * 100}%`,
      }}
    />
  );
}

export type ReelMotion = "spinning" | "stopping" | "stopped";
type Digit = Extract<CabinetFrame, number>;

export function ReelFace({ digit, motion }: { digit: number; motion: ReelMotion }) {
  const active = motion !== "stopped";
  return (
    <div className="reel-face" data-motion={motion}>
      {!active && <span className="sr-only">{digit}</span>}
      <div className="reel-tape" aria-hidden="true">
        {active && <CabinetSprite frame={((digit + 9) % 10) as Digit} className="reel-glyph reel-glyph-prev" />}
        <CabinetSprite frame={digit as Digit} className="reel-glyph" />
        {active && <CabinetSprite frame={((digit + 1) % 10) as Digit} className="reel-glyph reel-glyph-next" />}
      </div>
    </div>
  );
}

const SPARKS: CSSProperties[] = [
  { "--spark-x": "-156px", "--spark-y": "-48px" } as CSSProperties,
  { "--spark-x": "-91px", "--spark-y": "-81px" } as CSSProperties,
  { "--spark-x": "80px", "--spark-y": "-82px" } as CSSProperties,
  { "--spark-x": "144px", "--spark-y": "-39px" } as CSSProperties,
  { "--spark-x": "-86px", "--spark-y": "29px" } as CSSProperties,
  { "--spark-x": "87px", "--spark-y": "38px" } as CSSProperties,
];

export function JackpotSparks() {
  return (
    <div className="jackpot-particles" aria-hidden="true">
      {SPARKS.map((style, index) => (
        <span key={index} style={style}>
          <CabinetSprite frame={index % 2 === 0 ? "spark" : "coin"} />
        </span>
      ))}
    </div>
  );
}
