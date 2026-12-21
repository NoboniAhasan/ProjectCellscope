import { motion } from 'framer-motion';

interface MiniChartProps {
  data: number[];
  color?: 'primary' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'purple' | 'blue';
  className?: string;
  animate?: boolean;
  showArea?: boolean;
  strokeWidth?: number;
}

const colorMap = {
  primary: 'hsl(var(--primary))',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  cyan: '#06b6d4',
  purple: '#8b5cf6',
  blue: '#3b82f6',
};

export function MiniChart({
  data,
  color = 'primary',
  className = '',
  animate = true,
  showArea = true,
  strokeWidth = 2,
}: MiniChartProps) {
  if (!data.length || data.every((d) => d === 0)) {
    return (
      <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line
          x1="0"
          y1="50"
          x2="100"
          y2="50"
          stroke="hsl(var(--border))"
          strokeWidth={1}
          strokeDasharray="4 4"
        />
      </svg>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padding = 4;

  const points = data.map((value, i) => {
    const x = padding + (i / Math.max(1, data.length - 1)) * (100 - 2 * padding);
    const y = 100 - padding - ((value - min) / range) * (100 - 2 * padding);
    return { x, y };
  });

  const pathData = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');

  const areaPathData = [
    `M ${points[0].x.toFixed(2)} ${100 - padding}`,
    pathData,
    `L ${points[points.length - 1].x.toFixed(2)} ${100 - padding}`,
    'Z',
  ].join(' ');

  const strokeColor = colorMap[color];
  const fillColor = `${strokeColor}15`;

  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`minichart-gradient-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillColor} stopOpacity={0.5} />
          <stop offset="100%" stopColor={fillColor} stopOpacity={0} />
        </linearGradient>
      </defs>
      {showArea && (
        <motion.path
          d={areaPathData}
          fill={`url(#minichart-gradient-${color})`}
          initial={animate ? { opacity: 0 } : false}
          animate={animate ? { opacity: 1 } : false}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      )}
      <motion.path
        d={pathData}
        pathLength={1}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray="1 1"
        initial={animate ? { strokeDashoffset: 1 } : false}
        animate={animate ? { strokeDashoffset: 0 } : false}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
      {points.map((p, i) => (
        <motion.circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={3}
          fill={strokeColor}
          initial={animate ? { opacity: 0, scale: 0 } : false}
          animate={animate ? { opacity: 1, scale: 1 } : false}
          transition={{ delay: 0.5 + i * 0.05, duration: 0.3 }}
        />
      ))}
    </svg>
  );
}