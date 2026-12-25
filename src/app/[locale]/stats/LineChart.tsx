"use client";

/**
 * LineChart — isolated module so Next.js dynamic() can split it into its
 * own chunk. Imported only via the lazy wrapper in stats/page.tsx; never
 * import this file directly from a page or layout.
 */

import type { TimePoint, StatRange } from "../../../lib/api/stats";

export interface LineChartProps {
  points: TimePoint[];
  width?: number;
  height?: number;
  range: StatRange;
  color?: string;
  filled?: boolean;
  label?: string;
}

function fmtDate(ts: number, range: StatRange): string {
  const d = new Date(ts);
  if (range === "24h")
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function LineChart({
  points,
  width = 600,
  height = 120,
  range,
  color = "var(--brand)",
  filled = true,
  label,
}: LineChartProps) {
  if (!points.length)
    return (
      <div
        style={{
          width,
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ fontSize: 11, color: "var(--text-lo)" }}>No data</span>
      </div>
    );

  const PAD = { top: 8, right: 12, bottom: 24, left: 8 };
  const W = width - PAD.left - PAD.right;
  const H = height - PAD.top - PAD.bottom;

  const vals = points.map((p) => p.value);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const range_ = maxV - minV || 1;

  const xOf = (i: number) => PAD.left + (i / (points.length - 1)) * W;
  const yOf = (v: number) => PAD.top + H - ((v - minV) / range_) * H;

  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.value).toFixed(1)}`)
    .join(" ");
  const fillD = `${pathD} L${xOf(points.length - 1).toFixed(1)},${(PAD.top + H).toFixed(1)} L${PAD.left.toFixed(1)},${(PAD.top + H).toFixed(1)} Z`;

  const labelIdxs = [
    0,
    Math.floor(points.length * 0.25),
    Math.floor(points.length * 0.5),
    Math.floor(points.length * 0.75),
    points.length - 1,
  ];

  return (
    <svg width={width} height={height} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={`fill-${label ?? "chart"}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.18} />
          <stop offset="100%" stopColor={color} stopOpacity={0.01} />
        </linearGradient>
      </defs>
      {/* zero line at bottom */}
      <line
        x1={PAD.left}
        y1={PAD.top + H}
        x2={PAD.left + W}
        y2={PAD.top + H}
        stroke="var(--border-subtle)"
        strokeWidth={1}
      />
      {/* fill */}
      {filled && <path d={fillD} fill={`url(#fill-${label ?? "chart"})`} />}
      {/* line */}
      <path
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* x-axis labels */}
      {labelIdxs.map((i) => (
        <text
          key={i}
          x={xOf(i)}
          y={PAD.top + H + 14}
          textAnchor="middle"
          fontSize={9}
          fill="var(--text-lo)"
          fontFamily="var(--font-mono)"
        >
          {fmtDate(points[i].ts, range)}
        </text>
      ))}
    </svg>
  );
}
