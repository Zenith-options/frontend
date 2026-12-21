'use client';

import type { CSSProperties } from 'react';

export interface SparklineProps {
  /** Numeric series to render, oldest to newest. */
  data: number[];
  /** Width of the rendered sparkline in pixels. */
  width?: number;
  /** Height of the rendered sparkline in pixels. */
  height?: number;
  /** Stroke color; defaults to the brand token used on the full stats page. */
  stroke?: string;
  /** Accessible label for the sparkline. */
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

const DEFAULT_WIDTH = 120;
const DEFAULT_HEIGHT = 32;
const DEFAULT_STROKE = 'var(--brand)';

/**
 * Lightweight inline SVG sparkline.
 *
 * Intentionally avoids importing the shared charting module so the embed
 * route does not ship the full chart bundle.
 */
export default function Sparkline({
  data,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
  stroke = DEFAULT_STROKE,
  ariaLabel = 'Sparkline',
  className,
  style,
}: SparklineProps) {
  const points = Array.isArray(data)
    ? data.filter((value) => typeof value === 'number' && Number.isFinite(value))
    : [];

  if (points.length === 0) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className={className}
        style={style}
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke={stroke}
          strokeWidth={1.5}
          strokeDasharray="2 3"
          strokeLinecap="round"
          opacity={0.4}
        />
      </svg>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min;

  // Inset by half the stroke width so the line is never clipped at the edges.
  const padding = 1.5;
  const usableWidth = Math.max(width - padding * 2, 0);
  const usableHeight = Math.max(height - padding * 2, 0);

  const coords = points.map((value, index) => {
    const x =
      points.length === 1
        ? padding + usableWidth / 2
        : padding + (index / (points.length - 1)) * usableWidth;
    const y =
      range === 0
        ? padding + usableHeight / 2
        : padding + (1 - (value - min) / range) * usableHeight;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      className={className}
      style={style}
      preserveAspectRatio="none"
    >
      <polyline
        points={coords.join(' ')}
        fill="none"
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}