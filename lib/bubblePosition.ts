/** Geometry of the live camera bubble, in CSS pixels. Position is stored as
 *  fractions (0-1) of the free space inside the margins, so a corner stays a
 *  corner at any viewport or bubble size. */
export interface BubblePosition {
  fx: number;
  fy: number;
}

export const BUBBLE_POSITION_KEY = 'cameraBubblePosition'; // chrome.storage.local
export const DEFAULT_BUBBLE_POSITION: BubblePosition = { fx: 0, fy: 1 };
export const BUBBLE_SIZE = 200;
export const BUBBLE_MARGIN = 16;
const MIN_SIZE = 64;

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function bubbleSize(vw: number, vh: number): number {
  return Math.max(MIN_SIZE, Math.min(BUBBLE_SIZE, Math.floor(0.4 * Math.min(vw, vh))));
}

export function toPixels(
  pos: BubblePosition,
  vw: number,
  vh: number,
): { left: number; top: number; size: number } {
  const size = bubbleSize(vw, vh);
  const freeX = Math.max(0, vw - 2 * BUBBLE_MARGIN - size);
  const freeY = Math.max(0, vh - 2 * BUBBLE_MARGIN - size);
  return {
    left: BUBBLE_MARGIN + clamp01(pos.fx) * freeX,
    top: BUBBLE_MARGIN + clamp01(pos.fy) * freeY,
    size,
  };
}

export function fromPixels(left: number, top: number, vw: number, vh: number): BubblePosition {
  const size = bubbleSize(vw, vh);
  const freeX = vw - 2 * BUBBLE_MARGIN - size;
  const freeY = vh - 2 * BUBBLE_MARGIN - size;
  return {
    fx: freeX > 0 ? clamp01((left - BUBBLE_MARGIN) / freeX) : 0,
    fy: freeY > 0 ? clamp01((top - BUBBLE_MARGIN) / freeY) : 0,
  };
}

export function parsePosition(value: unknown): BubblePosition {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_BUBBLE_POSITION };
  const { fx, fy } = value as Record<string, unknown>;
  if (typeof fx !== 'number' || typeof fy !== 'number' || !Number.isFinite(fx) || !Number.isFinite(fy)) {
    return { ...DEFAULT_BUBBLE_POSITION };
  }
  return { fx: clamp01(fx), fy: clamp01(fy) };
}
