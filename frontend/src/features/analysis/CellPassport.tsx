import { useEffect, useMemo, useRef } from 'react';
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { FLAG_INFO, percentileRank, type ObjectQuality } from '../../lib/confidence';
import { useImage } from '../../hooks/useImage';
import type { CellMeasurement } from '../../types';

/** Zoomed crop of the selected object with its outline. */
export function ObjectCrop({ imageUrl, object: o }: { imageUrl: string; object: CellMeasurement }) {
  const img = useImage(imageUrl);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !img) return;
    const pad = Math.max(o.bbox.width, o.bbox.height) * 0.55 + 6;
    const sx = Math.max(0, o.bbox.x - pad);
    const sy = Math.max(0, o.bbox.y - pad);
    const sw = Math.min(img.naturalWidth - sx, o.bbox.width + pad * 2);
    const sh = Math.min(img.naturalHeight - sy, o.bbox.height + pad * 2);
    const scale = 168 / Math.max(sw, sh);
    c.width = Math.max(1, Math.round(sw * scale));
    c.height = Math.max(1, Math.round(sh * scale));
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    ctx.beginPath();
    o.contour.forEach(([x, y], i) => (i ? ctx.lineTo((x - sx) * scale, (y - sy) * scale) : ctx.moveTo((x - sx) * scale, (y - sy) * scale)));
    ctx.closePath();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 8;
    ctx.stroke();
  }, [img, o]);
  return <canvas ref={ref} aria-label={`Crop of object ${o.id}`} className="mx-auto max-h-[168px] max-w-full rounded-xl border border-border bg-ink-950" />;
}

/** "Cell passport": crop + radar fingerprint of the selected object versus the whole population. */
export function CellPassport({
  imageUrl,
  object: o,
  population,
  quality,
}: {
  imageUrl: string;
  object: CellMeasurement;
  population: CellMeasurement[];
  quality?: ObjectQuality;
}) {
  const data = useMemo(() => {
    const asp = (m: CellMeasurement) => Math.max(m.bbox.width, m.bbox.height) / Math.max(1, Math.min(m.bbox.width, m.bbox.height));
    return [
      { axis: 'Area', obj: percentileRank(population.map((m) => m.area), o.area), med: 50 },
      { axis: 'Perimeter', obj: percentileRank(population.map((m) => m.perimeter), o.perimeter), med: 50 },
      { axis: 'Circularity', obj: percentileRank(population.map((m) => m.circularity), o.circularity), med: 50 },
      { axis: 'Elongation', obj: percentileRank(population.map(asp), asp(o)), med: 50 },
      { axis: 'Confidence', obj: quality?.score ?? 100, med: 80 },
    ];
  }, [population, o, quality]);

  return (
    <div className="mt-5 space-y-3 border-t border-border pt-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Cell passport</p>
      <ObjectCrop imageUrl={imageUrl} object={o} />
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="hsl(var(--border))" />
            <PolarAngleAxis dataKey="axis" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
            <Radar name="Population median" dataKey="med" stroke="hsl(var(--muted-foreground))" fill="hsl(var(--muted-foreground))" fillOpacity={0.12} strokeDasharray="4 3" isAnimationActive={false} />
            <Radar name="This object" dataKey="obj" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.35} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-center text-[10px] text-muted-foreground">Percentile rank vs. all objects in this version (dashed = median)</p>
      {quality && quality.flags.length > 0 && (
        <ul className="space-y-1.5">
          {quality.flags.map((f) => (
            <li key={f} className="rounded-lg border border-amber-300/20 bg-amber-400/[0.07] px-3 py-1.5 text-xs text-amber-800">
              <b>{FLAG_INFO[f].label}.</b> <span className="opacity-80">{FLAG_INFO[f].hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
