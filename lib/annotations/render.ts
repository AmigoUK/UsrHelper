import { contrastInk, FONTS } from './style';
import type { Annotation, NoteAnnotation, PixelateAnnotation, Redaction, TextAnnotation } from './model';
import { layoutNote, NOTE_EDGE, NOTE_INK, NOTE_PAPER, noteFontSize } from './note';
import { mosaicBlockSize, pixelateBuffer } from './pixelate';
import { wrapText } from './wrapText';

/** Text annotations wrap to this fraction of the image width. */
export const TEXT_MAX_WIDTH_FRACTION = 0.4;

type Ctx = CanvasRenderingContext2D;

// Each crop has its own immutable base. Invalidate the mosaic when any mask moves.
const mosaics = new WeakMap<HTMLCanvasElement, { masks: string; canvas: HTMLCanvasElement }>();

/**
 * Draws the base image plus all annotations onto ctx (canvas must already be
 * sized to the image). Always cover the final scene with opaque redactions.
 */
export function renderScene(
  ctx: Ctx,
  base: HTMLCanvasElement,
  annotations: Annotation[],
): void {
  ctx.clearRect(0, 0, base.width, base.height);
  ctx.drawImage(base, 0, 0);

  const pixelates = annotations.filter((a): a is PixelateAnnotation => a.kind === 'pixelate');
  if (pixelates.length > 0) {
    // A mosaic block crossing a mask edge must not average the hidden pixels.
    const masks = JSON.stringify(annotations.filter(a => a.kind === 'redact'));
    let mosaic = mosaics.get(base);
    if (!mosaic || mosaic.masks !== masks) {
      drawRedactions(ctx, annotations);
      mosaic = { masks, canvas: buildMosaic(ctx.canvas) };
      mosaics.set(base, mosaic);
    }
    drawPixelates(ctx, mosaic.canvas, pixelates);
  }
  // A note's number is its position among the notes — the report reads the same
  // list, so the image and the JSON cannot disagree about which note is which.
  const noteNumbers = new Map<string, number>();
  annotations.filter((a) => a.kind === 'note').forEach((a, i) => noteNumbers.set(a.id, i + 1));

  for (const a of annotations) {
    if (a.kind !== 'pixelate' && a.kind !== 'redact') drawAnnotation(ctx, a, noteNumbers.get(a.id));
  }
  drawRedactions(ctx, annotations);
}

/** Round outwards so fractional pointer coordinates never leave translucent edges. */
export function drawRedactions(ctx: Ctx, annotations: Annotation[]) {
  ctx.save();
  ctx.fillStyle = '#000';
  for (const a of annotations) {
    if (a.kind !== 'redact' || a.w <= 0 || a.h <= 0) continue;
    const x = Math.floor(a.x);
    const y = Math.floor(a.y);
    ctx.fillRect(x, y, Math.ceil(a.x + a.w) - x, Math.ceil(a.y + a.h) - y);
  }
  ctx.restore();
}

/** Builds the pixelated copy of the base image used by the anonymization brush. */
function buildMosaic(base: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = base.width;
  canvas.height = base.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(base, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixelateBuffer(imageData, mosaicBlockSize(canvas.width));
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function drawPixelates(ctx: Ctx, mosaic: HTMLCanvasElement, strokes: PixelateAnnotation[]): void {
  const mask = document.createElement('canvas');
  mask.width = mosaic.width;
  mask.height = mosaic.height;
  const mctx = mask.getContext('2d')!;
  mctx.lineCap = 'round';
  mctx.lineJoin = 'round';
  mctx.strokeStyle = '#000';
  mctx.fillStyle = '#000';
  for (const stroke of strokes) {
    mctx.lineWidth = stroke.size;
    strokePath(mctx, stroke.points, stroke.size);
  }
  mctx.globalCompositeOperation = 'source-in';
  mctx.drawImage(mosaic, 0, 0);
  ctx.drawImage(mask, 0, 0);
}

function strokePath(ctx: Ctx, points: { x: number; y: number }[], size: number): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

/** Selection, preview and PNG export share the same font metrics. */
export function textLayout(ctx: Ctx, a: TextAnnotation) {
  const font = `700 ${a.size}px ${FONTS[a.font]}`;
  const pad = Math.ceil(a.size * 0.15);
  const lineHeight = a.size * 1.3;
  const maxWidth = Math.min(a.originalWidth - pad * 2, Math.max(a.size * 4, a.originalWidth * TEXT_MAX_WIDTH_FRACTION));
  ctx.save();
  ctx.font = font;
  const measure = (s: string) => ctx.measureText(s).width;
  const lines = wrapText(a.text, maxWidth, measure);
  const w = Math.max(...lines.map(measure)) + pad * 2;
  const h = lines.length * lineHeight + pad * 2;
  ctx.restore();
  const { x, y } = a;
  return { font, pad, lineHeight, lines, x, y, w, h };
}

export function notePlacement(ctx: Ctx, a: Pick<NoteAnnotation, 'text' | 'x' | 'y'>) {
  ctx.save();
  ctx.font = `500 ${noteFontSize(ctx.canvas.width)}px system-ui, sans-serif`;
  const layout = layoutNote(a.text, ctx.canvas.width, s => ctx.measureText(s).width);
  ctx.restore();
  const x = Math.max(0, Math.min(a.x, ctx.canvas.width - layout.width));
  const y = Math.max(0, Math.min(a.y, ctx.canvas.height - layout.height));
  return { layout, x, y };
}

function drawAnnotation(ctx: Ctx, a: Exclude<Annotation, Redaction>, noteNumber = 1): void {
  ctx.save();
  ctx.strokeStyle = a.color;
  ctx.fillStyle = a.color;
  ctx.lineWidth = a.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if ('line' in a) {
    if (a.line === 'dashed') ctx.setLineDash([4 * a.size, 3 * a.size]);
    if (a.line === 'dotted') ctx.setLineDash([0, 2.5 * a.size]);
  }

  switch (a.kind) {
    case 'pen':
      strokePath(ctx, a.points, a.size);
      break;
    case 'rect':
      ctx.strokeRect(a.x, a.y, a.w, a.h);
      break;
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(a.x + a.w / 2, a.y + a.h / 2, Math.abs(a.w / 2), Math.abs(a.h / 2), 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'arrow': {
      drawArrow(ctx, a.x1, a.y1, a.x2, a.y2, a.size);
      break;
    }
    case 'text': {
      const { font, pad, lineHeight, lines, x, y } = textLayout(ctx, a);
      ctx.font = font;
      ctx.textBaseline = 'alphabetic';
      ctx.strokeStyle = contrastInk(a.color);
      ctx.lineWidth = Math.max(2, a.size * 0.16);
      lines.forEach((line, i) => {
        const baseline = y + pad + a.size + i * lineHeight;
        if (a.outline) ctx.strokeText(line, x + pad, baseline);
        ctx.fillText(line, x + pad, baseline);
      });
      break;
    }
    case 'note': {
      const { layout, x, y } = notePlacement(ctx, a);
      const font = layout.font;
      ctx.font = `500 ${font}px system-ui, sans-serif`;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = font * 0.6;
      ctx.shadowOffsetY = font * 0.2;
      ctx.fillStyle = a.color || NOTE_PAPER;
      ctx.fillRect(x, y, layout.width, layout.height);
      ctx.restore();

      ctx.fillStyle = NOTE_EDGE;
      ctx.fillRect(x, y, layout.width, layout.header);

      ctx.fillStyle = NOTE_INK;
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${font * 0.95}px system-ui, sans-serif`;
      ctx.fillText(String(noteNumber), x + layout.padding, y + layout.header / 2);

      ctx.font = `500 ${font}px system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      layout.lines.forEach((line, i) =>
        ctx.fillText(line, x + layout.padding, y + layout.header + layout.padding + i * layout.lineHeight),
      );
      break;
    }
    case 'step': {
      const r = a.size / 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = contrastInk(a.color);
      if (a.outline) {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(2, r / 8);
        ctx.stroke();
      }
      ctx.font = `700 ${Math.round(r * 1.1)}px ${FONTS[a.font]}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(a.n), a.x, a.y + r * 0.05, r * 1.6);
      break;
    }
  }
  ctx.restore();
}

function drawArrow(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, size: number): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLength = Math.max(12, size * 4);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLength * Math.cos(angle - Math.PI / 6), y2 - headLength * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLength * Math.cos(angle + Math.PI / 6), y2 - headLength * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

/** Stamps the timestamp in the bottom-right corner (used at export time). */
export function stampTimestamp(ctx: Ctx, width: number, height: number, text: string): void {
  const fontSize = Math.max(12, Math.round(width / 90));
  ctx.save();
  ctx.font = `${fontSize}px system-ui, sans-serif`;
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  const padding = fontSize * 0.6;
  const metrics = ctx.measureText(text);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(
    width - metrics.width - padding * 2,
    height - fontSize - padding * 1.6,
    metrics.width + padding * 2,
    fontSize + padding * 1.6,
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, width - padding, height - padding * 0.8);
  ctx.restore();
}

/** Exclude the whole note even when only part of its paper is blacked out. */
export function exportNotes(ctx: Ctx, layers: Annotation[]) {
  const masks = layers.filter(a => a.kind === 'redact');
  let index = 0;
  return layers.flatMap(note => {
    if (note.kind !== 'note') return [];
    index++;
    const { x, y, layout } = notePlacement(ctx, note);
    const covered = masks.some(m => m.w > 0 && m.h > 0 &&
      Math.floor(m.x) < x + layout.width && Math.ceil(m.x + m.w) > x &&
      Math.floor(m.y) < y + layout.height && Math.ceil(m.y + m.h) > y);
    return covered ? [] : [{ index, text: note.text }];
  });
}
