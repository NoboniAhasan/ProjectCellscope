import { useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { BookOpen, CheckCircle2, Copy, Cpu, HelpCircle, Lightbulb, OctagonX, TriangleAlert, Wrench } from 'lucide-react';
import { Segmented } from '../../components/ui/Segmented';
import { SliderField } from '../../components/ui/SliderField';
import { Badge } from '../../components/ui/Badge';
import { MEASUREMENT_FORMULAS, STAGES } from '../../lib/pipelineInfo';
import { circularity, polygonPerimeter } from '../../lib/geometry';
import { fmt } from '../../lib/format';
import { cn } from '../../lib/cn';
import { histogram256, type PipelineResult } from '../../lib/imaging/pipeline';
import type { AnalysisParameters } from '../../types';
import { chartTooltip } from '../analysis/SizeHistogram';

export function StageDetails({
  stageIdx,
  result,
  params,
  onParams,
}: {
  stageIdx: number;
  result: PipelineResult;
  params: AnalysisParameters;
  onParams: (p: AnalysisParameters) => void;
}) {
  const info = STAGES[stageIdx];
  const summary = result.stages.find((s) => s.id === info.id);
  const set = (patch: Partial<AnalysisParameters>) => onParams({ ...params, ...patch });

  return (
    <motion.div key={info.id} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }} className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-3xl font-bold text-foreground">{info.num}</span>
          <h2 className="text-xl font-semibold leading-tight">{info.title}</h2>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge tone="violet" icon={<Cpu className="h-3 w-3" />}>{info.tech}</Badge>
          {summary && <Badge tone="slate">{summary.ms.toFixed(1)} ms</Badge>}
        </div>
      </div>

      <div className="group relative overflow-x-auto rounded-xl border border-border bg-muted px-3.5 py-3 font-mono text-[12px] leading-relaxed text-cyan-800">
        <span className="mr-2 select-none text-muted-foreground/80">py</span>
        {info.opencv}
        <button
          aria-label="Copy OpenCV call"
          onClick={() => {
            navigator.clipboard?.writeText(info.opencv);
            toast.success('Copied');
          }}
          className="absolute right-2 top-2 rounded-lg bg-muted p-1.5 text-foreground/85 opacity-0 transition hover:bg-muted group-hover:opacity-100"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
      </div>

      <dl className="space-y-3 text-sm">
        <Para icon={<BookOpen className="h-4 w-4 text-cyan-800" />} label="What" text={info.what} />
        <Para icon={<HelpCircle className="h-4 w-4 text-violet-800" />} label="Why" text={info.why} />
        <Para icon={<Wrench className="h-4 w-4 text-pink-800" />} label="How" text={info.how} />
      </dl>

      {/* live controls */}
      {(['blur', 'threshold', 'morphology', 'watershed', 'filtering'] as const).includes(info.id as never) && (
        <div className="space-y-4 rounded-2xl border border-border bg-muted p-4">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-800">
            <Lightbulb className="h-3.5 w-3.5" /> Try it — the whole pipeline re-runs live
          </p>
          {info.id === 'blur' && (
            <SliderField label="Gaussian σ" value={params.blurSigma} min={0.5} max={5} step={0.5} onChange={(v) => set({ blurSigma: v })} hint="Higher = smoother, but boundaries soften." />
          )}
          {info.id === 'threshold' && (
            <>
              <Segmented
                id="thr"
                size="sm"
                value={params.thresholdMethod}
                onChange={(m) => set({ thresholdMethod: m, thresholdValue: params.thresholdValue ?? result.autoThreshold })}
                options={[
                  { value: 'otsu', label: 'Auto (Otsu)' },
                  { value: 'manual', label: 'Manual' },
                ]}
              />
              <SliderField
                label="Threshold"
                value={params.thresholdMethod === 'manual' ? params.thresholdValue ?? result.autoThreshold : result.threshold}
                min={0}
                max={255}
                disabled={params.thresholdMethod !== 'manual'}
                marker={result.autoThreshold}
                markerLabel={`Otsu picks ${result.autoThreshold}`}
                onChange={(v) => set({ thresholdValue: v })}
                hint="Amber tick = the value Otsu’s method chose automatically."
              />
              <Segmented
                id="pol"
                size="sm"
                value={params.polarity}
                onChange={(v) => set({ polarity: v })}
                options={[
                  { value: 'bright_on_dark', label: 'Bright on dark' },
                  { value: 'dark_on_bright', label: 'Dark on bright' },
                ]}
              />
            </>
          )}
          {info.id === 'morphology' && (
            <SliderField label="Opening radius" value={params.morphRadius ?? 1} min={0} max={3} step={1} unit=" px" onChange={(v) => set({ morphRadius: v })} hint="0 turns opening off; larger removes bigger specks." />
          )}
          {info.id === 'watershed' && (
            <>
              <button
                role="switch"
                aria-checked={params.splitTouching !== false}
                onClick={() => set({ splitTouching: params.splitTouching === false })}
                className="flex w-full items-center justify-between rounded-xl border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
              >
                Split touching objects
                <span className={cn('relative h-6 w-11 rounded-full transition', params.splitTouching !== false ? 'bg-gradient-to-r from-cyan-400 to-violet-500' : 'bg-muted')}>
                  <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-muted shadow transition-all', params.splitTouching !== false ? 'left-[1.375rem]' : 'left-0.5')} />
                </span>
              </button>
              <SliderField label="Split sensitivity" value={params.splitSensitivity ?? 60} min={0} max={100} step={5} disabled={params.splitTouching === false} onChange={(v) => set({ splitSensitivity: v })} hint="Higher splits more aggressively (risk: cutting single cells)." />
            </>
          )}
          {info.id === 'filtering' && (
            <>
              <SliderField label="Min area" value={params.minArea} min={1} max={2000} step={5} unit=" px²" onChange={(v) => set({ minArea: Math.min(v, params.maxArea - 1) })} />
              <SliderField label="Max area" value={params.maxArea} min={100} max={50000} step={100} unit=" px²" onChange={(v) => set({ maxArea: Math.max(v, params.minArea + 1) })} />
            </>
          )}
        </div>
      )}

      {summary && (
        <dl className="grid grid-cols-2 gap-2.5">
          {Object.entries(summary.stats).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-border bg-muted px-3 py-2">
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 truncate text-sm font-medium tabular-nums text-foreground" title={String(v)}>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <Extras id={info.id} result={result} />
    </motion.div>
  );
}

function Para({ icon, label, text }: { icon: ReactNode; label: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
        <dd className="leading-relaxed text-foreground/85">{text}</dd>
      </div>
    </div>
  );
}

function Histogram({ hist, threshold, auto }: { hist: number[]; threshold?: number; auto?: number }) {
  const data = useMemo(() => {
    const out: Array<{ v: number; c: number }> = [];
    for (let i = 0; i < 256; i += 4) out.push({ v: i, c: Math.sqrt(hist[i] + hist[i + 1] + hist[i + 2] + hist[i + 3]) });
    return out;
  }, [hist]);
  const snap = (x: number) => Math.floor(x / 4) * 4;
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
          <defs>
            <linearGradient id="hg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.9} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="v" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={false} axisLine={false} tickLine={false} />
          <Tooltip {...chartTooltip} formatter={(v: number) => [Math.round(v * v), 'pixels']} labelFormatter={(l) => `intensity ${l}`} />
          <Area type="monotone" dataKey="c" stroke="#22d3ee" strokeWidth={2} fill="url(#hg)" animationDuration={800} />
          {auto != null && threshold != null && auto !== threshold && <ReferenceLine x={snap(auto)} stroke="#fbbf24" strokeDasharray="4 4" label={{ value: 'Otsu', fill: '#fbbf24', fontSize: 10, position: 'top' }} />}
          {threshold != null && <ReferenceLine x={snap(threshold)} stroke="#ff4d6d" strokeWidth={2} label={{ value: `T=${threshold}`, fill: '#ff4d6d', fontSize: 11, position: 'top' }} />}
        </AreaChart>
      </ResponsiveContainer>
      <p className="-mt-1 text-center text-[10px] text-muted-foreground">pixel intensity (square-root count so the dark background doesn’t hide the cells)</p>
    </div>
  );
}

function Extras({ id, result: r }: { id: string; result: PipelineResult }) {
  const grayHist = useMemo(() => (id === 'grayscale' ? histogram256(r.gray) : []), [id, r.gray]);

  if (id === 'validation') {
    return (
      <ul className="space-y-2">
        {r.validation.map((v, i) => (
          <motion.li key={v.label} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }} className="flex items-start gap-3 rounded-xl border border-border bg-muted px-3.5 py-2.5">
            {v.status === 'pass' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" /> : v.status === 'warn' ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" /> : <OctagonX className="mt-0.5 h-4 w-4 shrink-0 text-rose-800" />}
            <div className="text-sm">
              <p className="font-medium text-foreground">{v.label}</p>
              <p className="text-[13px] text-muted-foreground">{v.detail}</p>
            </div>
          </motion.li>
        ))}
      </ul>
    );
  }
  if (id === 'grayscale') {
    return (
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Brightness histogram</p>
        <Histogram hist={grayHist} />
      </div>
    );
  }
  if (id === 'threshold') {
    return (
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Intensity histogram & threshold</p>
        <Histogram hist={r.histogram} threshold={r.threshold} auto={r.autoThreshold} />
      </div>
    );
  }
  if (id === 'morphology') {
    const fg = r.mask.reduce((s, v) => s + v, 0) || 1;
    const sp = r.removedSpeckle.reduce((s, v) => s + v, 0);
    const ho = r.filledHoles.reduce((s, v) => s + v, 0);
    return (
      <div className="space-y-3">
        <Legend color="bg-[#ff4d6d]" label="Speckle removed" value={`${sp} px`} pct={(sp / fg) * 100} />
        <Legend color="bg-cyan-400" label="Holes filled" value={`${ho} px`} pct={(ho / fg) * 100} />
        <p className="text-[11px] text-muted-foreground">Switch the viewer to “What changed” to see exactly where.</p>
      </div>
    );
  }
  if (id === 'watershed') {
    return (
      <div className="rounded-xl border border-border bg-muted p-3.5 text-sm text-foreground/85">
        <p>
          <b className="text-foreground">{r.componentCount}</b> blob{r.componentCount === 1 ? '' : 's'} became <b className="text-foreground">{r.regionCount}</b> object{r.regionCount === 1 ? '' : 's'}
          {r.regionCount > r.componentCount ? <span className="text-lime-800"> — {r.regionCount - r.componentCount} touching cell{r.regionCount - r.componentCount === 1 ? '' : 's'} separated.</span> : '.'}
        </p>
        <p className="mt-2 text-[12px] text-muted-foreground">White lines in “Separated objects” mark where the flooding basins meet. Try the “Touching nuclei” sample to see it work.</p>
      </div>
    );
  }
  if (id === 'filtering') {
    const small = r.regions.filter((x) => x.status === 'too_small').length;
    const large = r.regions.filter((x) => x.status === 'too_large').length;
    return (
      <div className="space-y-2.5">
        <Legend color="bg-lime-400" label="Kept (coloured)" value={String(r.kept.length)} />
        <Legend color="bg-amber-400" label="Too small (amber)" value={String(small)} />
        <Legend color="bg-rose-500" label="Too large (red)" value={String(large)} />
      </div>
    );
  }
  if (id === 'measurements') {
    const rows = r.kept.slice(0, 8).map((k, i) => {
      const p = polygonPerimeter(k.contour);
      return { n: i + 1, area: k.areaPx2, p, c: circularity(k.areaPx2, p) };
    });
    return (
      <div className="space-y-4">
        <ul className="space-y-2">
          {MEASUREMENT_FORMULAS.map((f) => (
            <li key={f.name} className="rounded-xl border border-border bg-muted px-3.5 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{f.name}</p>
              <p className="font-mono text-[13px] text-cyan-800">{f.formula}</p>
              <p className="text-[11px] text-muted-foreground">{f.note}</p>
            </li>
          ))}
        </ul>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Area px²</th>
                <th className="px-3 py-2 text-left">Perim.</th>
                <th className="px-3 py-2 text-left">Circ.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.n} className="border-t border-border tabular-nums">
                  <td className="px-3 py-1.5 font-mono">{x.n}</td>
                  <td className="px-3 py-1.5">{fmt(x.area, 0)}</td>
                  <td className="px-3 py-1.5">{fmt(x.p, 1)}</td>
                  <td className="px-3 py-1.5">{x.c.toFixed(3)}</td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">No objects detected.</td>
                </tr>
              )}
            </tbody>
          </table>
          {r.kept.length > 8 && <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">+ {r.kept.length - 8} more in the full measurement table</p>}
        </div>
      </div>
    );
  }
  return null;
}

function Legend({ color, label, value, pct }: { color: string; label: string; value: string; pct?: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-foreground/85">
          <span className={cn('h-2.5 w-2.5 rounded-full', color)} />
          {label}
        </span>
        <span className="font-mono tabular-nums text-foreground">{value}</span>
      </div>
      {pct != null && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <motion.div className={cn('h-full rounded-full', color)} initial={{ width: 0 }} animate={{ width: `${Math.min(100, pct * 4)}%` }} />
        </div>
      )}
    </div>
  );
}
