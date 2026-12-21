import { motion } from 'framer-motion';

interface SparklineProps {
  data: number[];
  color?: string;
  className?: string;
  strokeWidth?: number;
  showArea?: boolean;
  animate?: boolean;
}

export function Sparkline({
  data,
  color = 'primary',
  className = '',
  strokeWidth = 2,
  showArea = true,
  animate = true,
}: SparklineProps) {
  if (!data.length) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((value, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = 100 - ((value - min) / range) * 100;
    return { x, y };
  });

  const pathData = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');

  const areaPathData = [
    `M ${points[0].x.toFixed(2)} 100`,
    pathData,
    `L ${points[points.length - 1].x.toFixed(2)} 100`,
    'Z',
  ].join(' ');

  const colorMap: Record<string, string> = {
    primary: 'hsl(var(--primary))',
    emerald: '#10b981',
    blue: '#3b82f6',
    purple: '#8b5cf6',
    amber: '#f59e0b',
    rose: '#f43f5e',
    cyan: '#06b6d4',
  };

  const strokeColor = colorMap[color] || color;
  const fillColor = `${strokeColor}15`;

  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sparkline-gradient-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillColor} stopOpacity={0.4} />
          <stop offset="100%" stopColor={fillColor} stopOpacity={0} />
        </linearGradient>
      </defs>
      {showArea && (
        <motion.path
          d={areaPathData}
          fill={`url(#sparkline-gradient-${color})`}
          initial={animate ? { opacity: 0 } : false}
          animate={animate ? { opacity: 1 } : false}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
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
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}