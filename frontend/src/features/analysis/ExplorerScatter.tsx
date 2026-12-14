import { useMemo } from 'react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { CellMeasurement } from '../../types';
import type { ObjectQuality } from '../../lib/confidence';
import { chartTooltip } from './SizeHistogram';

const LEVEL_FILL = { good: '#446c60', review: '#a96a25', suspect: '#ab4864' } as const;

interface P {
  id: number;
  area: number;
  circ: number;
  level: ObjectQuality['level'];
}

/** Area × circularity map, linked to the image: click a dot to select that cell. */
export function ExplorerScatter({
  objects,
  quality,
  selectedId,
  onSelect,
}: {
  objects: CellMeasurement[];
  quality: Map<number, ObjectQuality>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const data = useMemo<P[]>(() => objects.map((o) => ({ id: o.id, area: Math.round(o.area), circ: +o.circularity.toFixed(3), level: quality.get(o.id)?.level ?? 'good' })), [objects, quality]);
  return (
    <div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 10, left: -14, bottom: 4 }}>
            <CartesianGrid stroke="hsl(var(--border))" />
            <XAxis type="number" dataKey="area" name="Area" unit=" px²" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} domain={['dataMin - 50', 'dataMax + 50']} />
            <YAxis type="number" dataKey="circ" name="Circularity" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 1]} />
            <Tooltip {...chartTooltip} cursor={{ strokeDasharray: '3 3', stroke: 'hsl(var(--border))' }} formatter={(v: number, n: string) => [v, n]} labelFormatter={() => ''} />
            <Scatter
              data={data}
              isAnimationActive={false}
              onClick={(d: unknown) => {
                const id = (d as { id?: number; payload?: { id: number } }).id ?? (d as { payload?: { id: number } }).payload?.id;
                if (id != null) onSelect(id);
              }}
              shape={(props: unknown) => {
                const { cx = 0, cy = 0, payload } = props as { cx?: number; cy?: number; payload: P };
                const sel = payload.id === selectedId;
                return (
                  <g style={{ cursor: 'pointer' }}>
                    {sel && <circle cx={cx} cy={cy} r={11} fill="none" stroke="hsl(var(--foreground))" strokeWidth={2} opacity={0.9} />}
                    <circle cx={cx} cy={cy} r={sel ? 6 : 4.5} fill={LEVEL_FILL[payload.level]} fillOpacity={sel ? 1 : 0.75} stroke="rgba(0,0,0,0.4)" />
                  </g>
                );
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#446c60]" /> confident</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#a96a25]" /> review</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#ab4864]" /> suspect</span>
        <span className="ml-auto">Click a dot to locate the cell</span>
      </p>
    </div>
  );
}
