import type { FaceState } from "@/components/chat/face-state";
import { cn } from "@/lib/utils";

// A 16×12 pixel face, one <rect> per block of pixels. Colors come from
// currentColor (the face) and two theme colors: `hi` for the eye shine and
// `screen` for the dark pixels cut into an open mouth.
type Rect = [x: number, y: number, w: number, h: number];

const EYES_OPEN: Rect[] = [
  [3, 3, 3, 4],
  [10, 3, 3, 4],
];
const EYE_SHINE: Rect[] = [
  [4, 3, 1, 1],
  [11, 3, 1, 1],
];
const SMILE: Rect[] = [
  [4, 8, 1, 1],
  [5, 9, 6, 1],
  [11, 8, 1, 1],
];
const EYES_SHUT: Rect[] = [
  [3, 6, 3, 1],
  [10, 6, 3, 1],
];
// Three talking mouths: closed line, half open, wide open (with a dark
// inside). The half-open one is the still pose.
const MOUTH_LINE: Rect[] = [[5, 9, 6, 1]];
const MOUTH_OPEN: Rect[] = [[6, 8, 4, 2]];
const MOUTH_INSIDE: Rect[] = [[7, 9, 2, 1]];
const MOUTH_WIDE: Rect[] = [[5, 8, 6, 3]];
const MOUTH_WIDE_INSIDE: Rect[] = [[6, 9, 4, 1]];

const THINK_EYES: Rect[] = [
  [4, 2, 3, 3],
  [11, 2, 3, 3],
];
const THINK_SHINE: Rect[] = [
  [6, 2, 1, 1],
  [13, 2, 1, 1],
];
const THINK_MOUTH: Rect[] = [[7, 9, 4, 1]];
const THINK_DOTS: Rect[] = [
  [12, 10, 1, 1],
  [13, 10, 1, 1],
  [14, 10, 1, 1],
];

const SORRY: Rect[] = [
  [3, 5, 3, 1],
  [10, 5, 3, 1],
  [2, 4, 1, 1],
  [13, 4, 1, 1],
  [5, 9, 6, 1],
  [4, 10, 1, 1],
  [11, 10, 1, 1],
];

const LABELS: Record<FaceState, string> = {
  idle: "Pixel face, smiling",
  thinking: "Pixel face, thinking: eyes look up",
  talking: "Pixel face, talking",
  sorry: "Pixel face, sorry: flat eyes and a small frown",
};

function Rects({ rects, className }: { rects: Rect[]; className?: string }) {
  return rects.map(([x, y, w, h]) => (
    <rect
      key={`${x},${y}`}
      x={x}
      y={y}
      width={w}
      height={h}
      fill="currentColor"
      className={className}
    />
  ));
}

// Open eyes with their shine, plus shut eyes that only show for a blink.
function Eyes() {
  return (
    <>
      <g className="face-eyes-open">
        <Rects rects={EYES_OPEN} />
        <Rects rects={EYE_SHINE} className="fill-hi" />
      </g>
      <g className="face-eyes-shut">
        <Rects rects={EYES_SHUT} />
      </g>
    </>
  );
}

// Every animated frame is in the markup at once; CSS (face-* classes in
// globals.css) only switches their opacity, so nothing re-renders while the
// face moves. With motion off, the default opacities give a still pose.
function Frame({ state }: { state: FaceState }) {
  switch (state) {
    case "thinking":
      return (
        <>
          <Rects rects={THINK_EYES} />
          <Rects rects={THINK_SHINE} className="fill-hi" />
          <Rects rects={THINK_MOUTH} />
          {THINK_DOTS.map((dot, i) => (
            <g key={i} className={`face-dot face-dot-${i + 1}`}>
              <Rects rects={[dot]} />
            </g>
          ))}
        </>
      );
    case "talking":
      return (
        <>
          <Eyes />
          <g className="face-mouth face-mouth-1">
            <Rects rects={MOUTH_LINE} />
          </g>
          <g className="face-mouth face-mouth-2">
            <Rects rects={MOUTH_OPEN} />
            <Rects rects={MOUTH_INSIDE} className="fill-screen" />
          </g>
          <g className="face-mouth face-mouth-3">
            <Rects rects={MOUTH_WIDE} />
            <Rects rects={MOUTH_WIDE_INSIDE} className="fill-screen" />
          </g>
        </>
      );
    case "sorry":
      return <Rects rects={SORRY} />;
    default:
      return (
        <>
          <Eyes />
          <Rects rects={SMILE} />
        </>
      );
  }
}

// The glow sits on a wrapper that never moves, so a later animation of the
// face itself doesn't make the browser redraw the blur every frame.
export function PixelFace({
  state,
  className,
}: {
  state: FaceState;
  className?: string;
}) {
  return (
    <div
      className={cn(
        state === "sorry"
          ? "text-error drop-shadow-[0_0_2.5px_rgb(255_138_101/0.7)]"
          : "text-primary drop-shadow-[0_0_2.5px_rgb(102_255_153/0.75)]",
        className,
      )}
    >
      <svg
        viewBox="0 0 16 12"
        shapeRendering="crispEdges"
        role="img"
        aria-label={LABELS[state]}
        className="block h-full w-full"
      >
        <g className={state === "sorry" ? undefined : "face-bob"}>
          <Frame state={state} />
        </g>
      </svg>
    </div>
  );
}
