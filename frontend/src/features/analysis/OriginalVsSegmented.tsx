import { MediaImage } from '../../components/ui/MediaImage';
import { ContourOverlay, type OverlayItem } from '../../components/ui/ContourOverlay';
import { Curtain } from '../../components/ui/Curtain';
import type { CellMeasurement } from '../../types';

/** The slide-6 view: original image on one side, segmentation with numbered objects on the other. */
export function OriginalVsSegmented({
  imageUrl,
  width,
  height,
  objects,
  colorFor,
  labels = true,
}: {
  imageUrl: string;
  width: number;
  height: number;
  objects: CellMeasurement[];
  colorFor?: (o: CellMeasurement) => string | undefined;
  labels?: boolean;
}) {
  const items: OverlayItem[] = objects.map((o) => ({
    id: o.id,
    contour: o.contour,
    stroke: colorFor?.(o) ?? (o.source === 'added' ? '#a3e635' : '#ff4d6d'),
    fill: 'rgba(255,255,255,0.04)',
    label: o.id > 0 ? o.id : '+',
    cx: o.centroid.x,
    cy: o.centroid.y,
  }));
  const img = <MediaImage src={imageUrl} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />;
  return (
    <Curtain
      aspect={width / height}
      leftLabel="Original"
      rightLabel="Segmentation"
      initial={46}
      left={<div className="relative h-full w-full">{img}</div>}
      right={
        <div className="relative h-full w-full">
          {img}
          <ContourOverlay width={width} height={height} items={items} showLabels={labels && objects.length <= 150} />
        </div>
      }
    />
  );
}
