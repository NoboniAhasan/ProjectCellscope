import type { CellMeasurement } from '../../types';

export interface OverlayItem {
  id: number;
  contour: CellMeasurement['contour'];
  stroke?: string;
  fill?: string;
  dash?: string;
  label?: string | number;
  cx?: number;
  cy?: number;
}

/** Vector outlines drawn over an image of size width×height. Fills its (aspect-ratio) parent. */
export function ContourOverlay({
  width,
  height,
  items,
  strokeWidth = 1.6,
  showLabels,
  className = 'absolute inset-0 h-full w-full',
}: {
  width: number;
  height: number;
  items: OverlayItem[];
  strokeWidth?: number;
  showLabels?: boolean;
  className?: string;
}) {
  const fs = Math.max(8, width / 42);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" className={className} aria-hidden>
      {items.map((o) => (
        <polygon
          key={o.id}
          points={o.contour.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}
          fill={o.fill ?? 'none'}
          stroke={o.stroke ?? '#ff4d6d'}
          strokeWidth={strokeWidth}
          strokeDasharray={o.dash}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {showLabels &&
        items.map((o) =>
          o.label != null && o.cx != null && o.cy != null ? (
            <text
              key={`t${o.id}`}
              x={o.cx}
              y={o.cy}
              fontSize={fs}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#a3e635"
              stroke="rgba(0,0,0,0.75)"
              strokeWidth={fs / 5}
              paintOrder="stroke"
              fontWeight={700}
              fontFamily="inherit"
            >
              {o.label}
            </text>
          ) : null,
        )}
    </svg>
  );
}
