import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Image as KImage, Layer, Line, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import { Check, Maximize, Minus, Plus, Undo2, X } from 'lucide-react';
import { useImage } from '../../hooks/useImage';
import { cn } from '../../lib/cn';
import type { CellMeasurement, Contour } from '../../types';

export type CanvasMode = 'select' | 'add' | 'region' | 'polygon';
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
  contour?: Contour;
}

interface Props {
  imageUrl: string;
  objects: CellMeasurement[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  mode?: CanvasMode;
  onDraw?: (box: Box) => void;
  onPolygon?: (contour: Contour) => void;
  polygonColor?: string;
  draftContour?: Contour;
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
  onPolygon,
  polygonColor = LIME,
  draftContour,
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
  const [polyPts, setPolyPts] = useState<Contour>([]);
  const [cursorPt, setCursorPt] = useState<[number, number] | null>(null);

  useEffect(() => {
    if (mode !== 'polygon') {
      setPolyPts([]);
      setCursorPt(null);
    }
  }, [mode]);

  const finishPolygon = useCallback(() => {
    if (polyPts.length < 3) return;
    const pts = polyPts;
    setPolyPts([]);
    setCursorPt(null);
    onPolygon?.(pts);
  }, [polyPts, onPolygon]);

  useEffect(() => {
    if (mode !== 'polygon') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' && polyPts.length >= 3) {
        e.preventDefault();
        finishPolygon();
      } else if (e.key === 'Escape') {
        setPolyPts([]);
        setCursorPt(null);
      } else if (e.key === 'Backspace' && polyPts.length > 0) {
        e.preventDefault();
        setPolyPts((p) => p.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, polyPts.length, finishPolygon]);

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
          if (mode === 'select' && e.target === e.target.getStage()) {
            onSelect(null);
            return;
          }
          if (mode === 'polygon') {
            const p = toImg(e.target.getStage()!);
            if (!p) return;
            if (polyPts.length >= 3) {
              const [fx, fy] = polyPts[0];
              if (Math.hypot(p.x - fx, p.y - fy) * view.scale < 12) {
                finishPolygon();
                return;
              }
            }
            setPolyPts((prev) => [...prev, [p.x, p.y]]);
          }
        }}
        onDblClick={() => {
          if (mode === 'polygon' && polyPts.length >= 3) finishPolygon();
        }}
        onMouseDown={(e) => {
          if (mode === 'select' || mode === 'polygon') return;
          const p = toImg(e.target.getStage()!);
          if (p) setDraft({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        }}
        onMouseMove={(e) => {
          if (mode === 'polygon') {
            const p = toImg(e.target.getStage()!);
            if (p) setCursorPt([p.x, p.y]);
            return;
          }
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
          {annotations.map((a) => (
            <Fragment key={a.id}>
              {a.region && (
                <Rect
                  {...a.region}
                  stroke={AMBER}
                  strokeWidth={2}
                  dash={[8, 5]}
                  strokeScaleEnabled={false}
                  fill="rgba(251,191,36,0.08)"
                  listening={false}
                />
              )}
              {a.contour && a.contour.length >= 3 && (
                <Line
                  points={a.contour.flat()}
                  closed
                  lineJoin="round"
                  stroke={AMBER}
                  strokeWidth={2.2}
                  dash={[8, 5]}
                  strokeScaleEnabled={false}
                  fill="rgba(251,191,36,0.10)"
                  listening={false}
                />
              )}
            </Fragment>
          ))}
          {draftContour && draftContour.length >= 3 && (
            <Line
              points={draftContour.flat()}
              closed
              lineJoin="round"
              stroke={polygonColor}
              strokeWidth={2.4}
              dash={[6, 4]}
              strokeScaleEnabled={false}
              fill="rgba(251,191,36,0.14)"
              listening={false}
            />
          )}
          {polyPts.length > 0 && (
            <>
              <Line
                points={(cursorPt ? [...polyPts, cursorPt] : polyPts).flat()}
                closed={polyPts.length >= 3 && !cursorPt}
                lineJoin="round"
                stroke={polygonColor}
                strokeWidth={2.2}
                dash={[6, 4]}
                strokeScaleEnabled={false}
                fill={polyPts.length >= 3 ? 'rgba(163,230,53,0.10)' : undefined}
                listening={false}
              />
              {polyPts.map(([px, py], i) => (
                <Circle
                  key={i}
                  x={px}
                  y={py}
                  radius={(i === 0 ? 5.5 : 3.5) / view.scale}
                  fill={i === 0 ? polygonColor : '#ffffff'}
                  stroke="#000000"
                  strokeWidth={1 / view.scale}
                  listening={false}
                />
              ))}
            </>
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
      {mode === 'polygon' && (
        <div className="image-label absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-xs">
          <span>{polyPts.length === 0 ? 'Click to place polygon points' : `${polyPts.length} pts — click first point or Finish`}</span>
          {polyPts.length > 0 && (
            <button type="button" onClick={() => setPolyPts((p) => p.slice(0, -1))} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/15" aria-label="Undo last point">
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
          )}
          {polyPts.length >= 3 && (
            <button type="button" onClick={finishPolygon} className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 font-semibold text-white hover:bg-emerald-600">
              <Check className="h-3.5 w-3.5" /> Finish
            </button>
          )}
          {polyPts.length > 0 && (
            <button type="button" onClick={() => { setPolyPts([]); setCursorPt(null); }} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/15" aria-label="Cancel polygon">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>
      )}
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
