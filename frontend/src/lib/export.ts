import type { AnalysisRun, CellMeasurement, Experiment, QualityWarning } from '../types';
import { summarize } from './geometry';
import { POLARITY_LABEL, PRESETS } from './presets';

export function measurementsToCsv(run: AnalysisRun, ms: CellMeasurement[]): string {
  const head = [
    `# CellScope export — run ${run.id}, version ${run.version} (${run.kind})`,
    `# Areas are in px² (uncalibrated). Objects are CANDIDATE cells, not confirmed cells.`,
    `object_id,area_px2,perimeter_px,circularity,centroid_x,centroid_y,bbox_x,bbox_y,bbox_w,bbox_h,source`,
  ];
  const rows = ms.map((m) =>
    [
      m.id,
      m.area.toFixed(2),
      m.perimeter.toFixed(2),
      m.circularity.toFixed(4),
      m.centroid.x.toFixed(2),
      m.centroid.y.toFixed(2),
      m.bbox.x.toFixed(2),
      m.bbox.y.toFixed(2),
      m.bbox.width.toFixed(2),
      m.bbox.height.toFixed(2),
      m.source,
    ].join(','),
  );
  return [...head, ...rows].join('\n');
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the image.'));
    img.src = url;
  });
}

export async function renderAnnotatedCanvas(imageUrl: string, ms: CellMeasurement[]): Promise<HTMLCanvasElement> {
  const img = await loadImage(imageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.lineWidth = Math.max(1.5, canvas.width / 600);
  ctx.lineJoin = 'round';
  for (const m of ms) {
    ctx.strokeStyle = m.source === 'added' ? '#a3e635' : '#ff4d6d';
    ctx.beginPath();
    m.contour.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
  return canvas;
}

export async function renderAnnotatedPng(imageUrl: string, ms: CellMeasurement[]): Promise<Blob> {
  const canvas = await renderAnnotatedCanvas(imageUrl, ms);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed.'))), 'image/png'),
  );
}

export async function buildPdfReport(args: {
  experiment: Experiment;
  run: AnalysisRun;
  measurements: CellMeasurement[];
  warnings: QualityWarning[];
  imageUrl: string;
}): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const { experiment, run, measurements, warnings, imageUrl } = args;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  let y = 48;

  doc.setFillColor(8, 12, 24);
  doc.rect(0, 0, W, 90, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('CellScope analysis report', 40, 52);
  doc.setFontSize(10);
  doc.setTextColor(160, 170, 200);
  doc.text('DEMO RESULT — browser preview analysis. Educational/research use only.', 40, 72);

  y = 120;
  doc.setTextColor(20, 24, 40);
  doc.setFontSize(15);
  doc.text(experiment.title, 40, y);
  y += 18;
  doc.setFontSize(10);
  doc.setTextColor(90, 96, 120);
  doc.text(
    `Version ${run.version} (${run.kind}) · generated ${new Date().toLocaleString()} · algorithm ${run.algorithmVersion}`,
    40,
    y,
  );
  y += 22;

  const s = summarize(measurements);
  const preset = PRESETS[run.parameters.preset];
  doc.setTextColor(20, 24, 40);
  doc.setFontSize(11);
  const lines = [
    `Candidate objects: ${s.count}`,
    `Mean area: ${s.meanArea.toFixed(1)} px² (median ${s.medianArea.toFixed(1)})`,
    `Mean perimeter: ${s.meanPerimeter.toFixed(1)} px`,
    `Mean circularity: ${s.meanCircularity.toFixed(3)}`,
    `Preset: ${preset.name} · ${POLARITY_LABEL[run.parameters.polarity]}`,
    `Blur sigma ${run.parameters.blurSigma} · min area ${run.parameters.minArea} px² · max area ${run.parameters.maxArea} px²`,
  ];
  lines.forEach((l) => {
    doc.text(l, 40, y);
    y += 15;
  });
  if (run.changeNote) {
    doc.text(`Change note: ${run.changeNote}`, 40, y);
    y += 15;
  }
  y += 6;

  try {
    const canvas = await renderAnnotatedCanvas(imageUrl, measurements);
    const data = canvas.toDataURL('image/jpeg', 0.85);
    const maxW = W - 80;
    const maxH = 300;
    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    doc.addImage(data, 'JPEG', 40, y, canvas.width * ratio, canvas.height * ratio);
    y += canvas.height * ratio + 20;
  } catch {
    /* image optional */
  }

  doc.setFontSize(12);
  doc.text('Quality warnings', 40, y);
  y += 16;
  doc.setFontSize(10);
  if (!warnings.length) {
    doc.text('No quality warnings were raised.', 40, y);
    y += 14;
  }
  warnings.forEach((w) => {
    const t = doc.splitTextToSize(`• ${w.message} — ${w.suggestion}`, W - 80);
    doc.text(t, 40, y);
    y += t.length * 13;
  });

  doc.setFontSize(8);
  doc.setTextColor(120, 126, 150);
  doc.text(
    'Objects are candidate cells detected by automated analysis and may contain errors. Not for medical diagnosis.',
    40,
    doc.internal.pageSize.getHeight() - 30,
  );
  return doc.output('blob');
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
