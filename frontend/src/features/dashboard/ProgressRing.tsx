import { motion } from 'framer-motion';

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
  color?: 'primary' | 'emerald' | 'amber' | 'rose' | 'muted' | 'cyan' | 'purple';
  className?: string;
}

const colorMap = {
  primary: 'hsl(var(--primary))',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  muted: 'hsl(var(--muted-foreground))',
  cyan: '#06b6d4',
  purple: '#8b5cf6',
};

export function ProgressRing({
  value,
  size = 56,
  strokeWidth = 5,
  showLabel = true,
  color = 'primary',
  className = '',
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, value)) / 100);
  const strokeColor = colorMap[color];

  return (
    <div className={cn('flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </svg>
      {showLabel && (
        <motion.span
          className="absolute font-display font-bold tabular-nums"
          style={{ fontSize: size * 0.18 }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}
        >
          {Math.round(value)}%
        </motion.span>
      )}
    </div>
  );
}

import { cn } from '../../lib/cn';