import { AnimatePresence, motion } from 'framer-motion';
import { MousePointerClick } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { fmt } from '../../lib/format';
import type { CellMeasurement } from '../../types';
import type { ObjectQuality } from '../../lib/confidence';
import { CellPassport } from './CellPassport';

export function ObjectInspector({
  object: m,
  imageUrl,
  population,
  quality,
}: {
  object?: CellMeasurement;
  imageUrl?: string;
  population?: CellMeasurement[];
  quality?: ObjectQuality;
}) {
  return (
    <AnimatePresence mode="wait">
      {m ? (
        <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold">
              Object <span className="gradient-text">{m.id > 0 ? `#${m.id}` : '(new)'}</span>
            </h3>
            {m.source !== 'automated' && <Badge tone="green">{m.source}</Badge>}
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Area" value={`${fmt(m.area, 0)} px²`} />
            <Stat label="Perimeter" value={`${fmt(m.perimeter, 1)} px`} />
            <Stat label="Centroid" value={`${fmt(m.centroid.x, 0)}, ${fmt(m.centroid.y, 0)}`} />
            <Stat label="Bounding box" value={`${fmt(m.bbox.width, 0)}×${fmt(m.bbox.height, 0)}`} />
          </dl>
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="uppercase tracking-wider text-muted-foreground">Circularity</span>
              <span className="font-medium tabular-nums text-foreground">{m.circularity.toFixed(3)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, m.circularity * 100)}%` }}
                transition={{ duration: 0.6 }}
              />
            </div>
          </div>
          {imageUrl && population && population.length > 0 && <CellPassport imageUrl={imageUrl} object={m} population={population} quality={quality} />}
        </motion.div>
      ) : (
        <motion.div key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center py-6 text-center">
          <MousePointerClick className="h-8 w-8 text-muted-foreground/80" />
          <p className="mt-3 text-sm text-muted-foreground">Click an outline on the image or a row in the table to inspect it.</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
