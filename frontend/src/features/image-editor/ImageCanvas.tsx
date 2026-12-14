import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image as KImage, Layer, Line, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useImage } from '../../hooks/useImage';
import { cn } from '../../lib/cn';
import type { CellMeasurement } from '../../types';

export type CanvasMode = 'select' | 'add' | 'region';
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface CanvasAnnotation {
  id: number;
  objectId?: number;
  region?: Box;
}

interface Props {
  imageUrl: string;
  objects: CellMeasurement[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  mode?: CanvasMode;
  onDraw?: (box: Box) => void;
  showOutlines?: boolean;
  showMask?: boolean;
  annotations?: CanvasAnnotation[];
  colorFor?: (o: CellMeasurement) => string | undefined;
  showLabels?: boolean;
  fitSignal?: number;
  height?: number;
  className?: string;
}

const RED = '#ff4d6d';
const CYAN = '#22d3ee';
const LIME = '#a3e635';
const AMBER = '#fbbf24';

/** Interactive Konva viewer: wheel-zoom, drag-pan, click-to-select outlines, drag-to-draw. */
export function ImageCanvas({
  imageUrl,
  objects,
  selectedId,
  onSelect,
  mode = 'select',
  onDraw,
  showOutlines = true,
  showMask = false,
  annotations = [],
  colorFor,
  showLabels = false,
  fitSignal = 0,
  height = 540,
  className,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const img = useImage(imageUrl);
  const [size, setSize] = useState({ w: 800, h: height });
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(200, e.contentRect.width), h: height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  const fit = useCallback(() => {
    if (!img) return;
    const s = Math.min(size.w / img.naturalWidth, size.h / img.naturalHeight) * 0.96;
    setView({ scale: s, x: (size.w - img.naturalWidth * s) / 2, y: (size.h - img.naturalHeight * s) / 2 });
  }, [img, size.w, size.h]);

  useEffect(() => {
    fit();
  }, [fit, fitSignal]);

  const zoomBy = (factor: number, cx = size.w / 2, cy = size.h / 2) => {
    setView((v) => {
      const ns = Math.min(40, Math.max(0.05, v.scale * factor));
      const mx = (cx - v.x) / v.scale;
      const my = (cy - v.y) / v.scale;
      return { scale: ns, x: cx - mx * ns, y: cy - my * ns };
    });
  };

  const toImg = (stage: Konva.Stage) => {
    const p = stage.getPointerPosition();
    return p ? { x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale } : null;
  };

  const annotatedObjectIds = useMemo(() => new Set(annotations.map((a) => a.objectId).filter((x): x is number => x != null)), [annotations]);

  const finishDraft = () => {
    if (!draft) return;
    const x = Math.min(draft.x0, draft.x1);
    const y = Math.min(draft.y0, draft.y1);
    const width = Math.abs(draft.x1 - draft.x0);
    const height_ = Math.abs(draft.y1 - draft.y0);
    setDraft(null);
    if (width > 3 && height_ > 3) onDraw?.({ x, y, width, height: height_ });
  };

  return (
    <div
      ref={wrap}
      className={cn(
        'relative w-full min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-ink-950',
        mode === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair',
        className,
      )}
      style={{ height }}
    >
      {!img && <div className="skeleton absolute inset-0 !rounded-none" />}
      <Stage
        width={size.w}
        height={size.h}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={mode === 'select'}
        dragDistance={4}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) setView((v) => ({ ...v, x: e.target.x(), y: e.target.y() }));
        }}
        onWheel={(e) => {
          e.evt.preventDefault();
          const p = e.target.getStage()?.getPointerPosition();
          if (p) zoomBy(e.evt.deltaY > 0 ? 1 / 1.12 : 1.12, p.x, p.y);
        }}
        onClick={(e) => {
          if (mode === 'select' && e.target === e.target.getStage()) onSelect(null);
        }}
        onMouseDown={(e) => {
          if (mode === 'select') return;
          const p = toImg(e.target.getStage()!);
          if (p) setDraft({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        }}
        onMouseMove={(e) => {
          if (!draft) return;
          const p = toImg(e.target.getStage()!);
          if (p) setDraft({ ...draft, x1: p.x, y1: p.y });
        }}
        onMouseUp={finishDraft}
        onMouseLeave={finishDraft}
      >
        <Layer listening={false}>{img && <KImage image={img} width={img.naturalWidth} height={img.naturalHeight} />}</Layer>

        <Layer listening={mode === 'select'}>
          {showOutlines &&
            objects.map((o) => {
              const selected = o.id === selectedId;
              const hovered = o.id === hover;
              const annotated = annotatedObjectIds.has(o.id);
              return (
                <Line
                  key={o.id}
                  points={o.contour.flat()}
                  closed
                  lineJoin="round"
                  stroke={selected ? CYAN : annotated ? AMBER : colorFor?.(o) ?? (o.source === 'added' ? LIME : RED)}
                  strokeWidth={selected ? 3 : annotated ? 2.5 : 1.6}
                  strokeScaleEnabled={false}
                  fill={selected ? 'rgba(34,211,238,0.22)' : hovered ? 'rgba(255,77,109,0.25)' : showMask ? 'rgba(255,77,109,0.35)' : undefined}
                  shadowColor={selected ? CYAN : undefined}
                  shadowBlur={selected ? 14 : 0}
                  hitStrokeWidth={8}
                  perfectDrawEnabled={false}
                  onClick={() => onSelect(o.id)}
                  onTap={() => onSelect(o.id)}
                  onMouseEnter={(e) => {
                    setHover(o.id);
                    if (mode === 'select') e.target.getStage()!.container().style.cursor = 'pointer';
                  }}
                  onMouseLeave={(e) => {
                    setHover(null);
                    e.target.getStage()!.container().style.cursor = '';
                  }}
                />
              );
            })}
          {showLabels &&
            objects.length <= 300 &&
            objects.map((o) => (
              <Text
                key={`t${o.id}`}
                text={o.id > 0 ? String(o.id) : '+'}
                x={o.centroid.x - 20 / view.scale}
                y={o.centroid.y - 6 / view.scale}
                width={40 / view.scale}
                align="center"
                fontSize={Math.max(6, 12 / view.scale)}
                fontStyle="bold"
                fill="#a3e635"
                shadowColor="black"
                shadowBlur={3}
                listening={false}
              />
            ))}
          {annotations.map(
            (a) =>
              a.region && (
                <Rect
                  key={a.id}
                  {...a.region}
                  stroke={AMBER}
                  strokeWidth={2}
                  dash={[8, 5]}
                  strokeScaleEnabled={false}
                  fill="rgba(251,191,36,0.08)"
                  listening={false}
                />
              ),
          )}
          {draft && (
            <Rect
              x={Math.min(draft.x0, draft.x1)}
              y={Math.min(draft.y0, draft.y1)}
              width={Math.abs(draft.x1 - draft.x0)}
              height={Math.abs(draft.y1 - draft.y0)}
              stroke={mode === 'add' ? LIME : AMBER}
              dash={[6, 4]}
              strokeWidth={2}
              strokeScaleEnabled={false}
              fill={mode === 'add' ? 'rgba(163,230,53,0.12)' : 'rgba(251,191,36,0.12)'}
              cornerRadius={mode === 'add' ? 9999 : 0}
              listening={false}
            />
          )}
        </Layer>
      </Stage>

      <div className="image-label absolute right-3 top-3 flex items-center gap-0.5 p-1">
        <ZoomBtn label="Zoom in" onClick={() => zoomBy(1.25)}>
          <Plus className="h-4 w-4" />
        </ZoomBtn>
        <ZoomBtn label="Zoom out" onClick={() => zoomBy(1 / 1.25)}>
          <Minus className="h-4 w-4" />
        </ZoomBtn>
        <ZoomBtn label="Fit to view" onClick={fit}>
          <Maximize className="h-4 w-4" />
        </ZoomBtn>
      </div>
      <div className="image-label pointer-events-none absolute bottom-3 left-3 px-3 py-1 text-[11px]">
        {Math.round(view.scale * 100)}% · scroll to zoom · drag to pan
      </div>
    </div>
  );
}

function ZoomBtn({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-full p-2 text-white/85 transition hover:bg-white/15 hover:text-white"
    >
      {children}
    </button>
  );
}
