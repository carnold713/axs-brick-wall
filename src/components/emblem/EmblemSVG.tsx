import { EMBLEM_MOTIFS } from "@/config/emblems";
import type { EmblemMotif } from "@/config/branches";

/**
 * Procedural stylized emblem as SVG strokes. Used in branch tiles, the
 * loading etch sequence, and OG-adjacent 2D contexts. `progress` (0–1)
 * drives the stroke-by-stroke etch via CSS custom properties.
 */
export function EmblemSVG({
  motif,
  size = 64,
  color = "currentColor",
  strokeWidth = 3,
  progress,
  className,
}: {
  motif: EmblemMotif;
  size?: number;
  color?: string;
  strokeWidth?: number;
  progress?: number;
  className?: string;
}) {
  const lines = EMBLEM_MOTIFS[motif];
  const toPath = (pts: [number, number][]) =>
    pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${(x * 45).toFixed(2)},${(-y * 45).toFixed(2)}`).join(" ");

  return (
    <svg
      viewBox="-50 -50 100 100"
      width={size}
      height={size}
      className={`etch-emblem ${className ?? ""}`}
      style={
        progress !== undefined
          ? ({ "--etch-progress": progress } as React.CSSProperties)
          : undefined
      }
      aria-hidden="true"
    >
      {lines.map((pts, i) => (
        <path
          key={i}
          d={toPath(pts)}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
