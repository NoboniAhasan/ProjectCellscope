import { cn } from '../../lib/cn';

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit,
  disabled,
  marker,
  markerLabel,
  hint,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
  disabled?: boolean;
  /** draws a tick on the track (e.g. the auto-picked threshold) */
  marker?: number;
  markerLabel?: string;
  hint?: string;
  format?: (v: number) => string;
}) {
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div className={cn('transition-opacity', disabled && 'opacity-40')}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <label className="label !mb-0">{label}</label>
        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums text-cyan-800">
          {format ? format(value) : value}
          {unit}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          className="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {marker != null && (
          <span
            title={markerLabel}
            className="pointer-events-none absolute -top-1.5 h-4 w-0.5 rounded bg-amber-300"
            style={{ left: `calc(${pct(marker)}% )` }}
          />
        )}
      </div>
      {hint && <p className="mt-1.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
