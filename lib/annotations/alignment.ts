import type { Point } from './model';

export interface Bounds extends Point {
  w: number;
  h: number;
}

interface Match {
  offset: number;
  guide: number;
}

/** Compare centers with centers and parallel edges with edges. Prefer the
 * closest match on each axis, keeping center matches on equal distances. */
function nearest(start: number, span: number, targets: Bounds[], axis: 'x' | 'y', limit: number) {
  let best: Match | undefined;
  function consider(from: number, guide: number) {
    const offset = guide - from;
    if (Math.abs(offset) <= limit && (!best || Math.abs(offset) < Math.abs(best.offset))) {
      best = { offset, guide };
    }
  }
  const size = axis === 'x' ? 'w' : 'h';
  for (const target of targets) consider(start + span / 2, target[axis] + target[size] / 2);
  for (const target of targets) {
    for (const edge of [target[axis], target[axis] + target[size]]) {
      consider(start, edge);
      consider(start + span, edge);
    }
  }
  return best;
}

/** Always measure from the unsnapped position. Five CSS pixels should feel
 * the same on a full-page capture and a small region. */
export function alignBounds(box: Bounds, targets: Bounds[], scale: number) {
  const limit = 5 * scale;
  return {
    x: nearest(box.x, box.w, targets, 'x', limit),
    y: nearest(box.y, box.h, targets, 'y', limit),
  };
}

export function groupBounds(boxes: Bounds[]): Bounds {
  const x = Math.min(...boxes.map(b => b.x));
  const y = Math.min(...boxes.map(b => b.y));
  return {
    x, y,
    w: Math.max(...boxes.map(b => b.x + b.w)) - x,
    h: Math.max(...boxes.map(b => b.y + b.h)) - y,
  };
}

export const alignments = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const;
export type Alignment = typeof alignments[number];

export function groupOffsets(boxes: Bounds[], mode: Alignment): Point[] {
  if (boxes.length < 2) return boxes.map(() => ({ x: 0, y: 0 }));
  const g = groupBounds(boxes);
  return boxes.map(b => {
    switch (mode) {
      case 'left': return { x: g.x - b.x, y: 0 };
      case 'center': return { x: g.x - b.x + (g.w - b.w) / 2, y: 0 };
      case 'right': return { x: g.x - b.x + g.w - b.w, y: 0 };
      case 'top': return { x: 0, y: g.y - b.y };
      case 'middle': return { x: 0, y: g.y - b.y + (g.h - b.h) / 2 };
      case 'bottom': return { x: 0, y: g.y - b.y + g.h - b.h };
    }
  });
}

/** Space centers in their current spatial order. Keep drawing order and numbering intact. */
export function markerOffsets(points: Point[], axis: 'x' | 'y'): Point[] {
  const cross = axis === 'x' ? 'y' : 'x';
  const order = points.map((_, i) => i).sort((a, b) => points[a][axis] - points[b][axis]);
  const offsets = points.map(() => ({ x: 0, y: 0 }));
  if (points.length < 3) return offsets;
  const start = points[order[0]][axis];
  const span = points[order[order.length - 1]][axis] - start;
  if (!span) return offsets;
  const values = points.map(p => p[cross]);
  const line = (Math.min(...values) + Math.max(...values)) / 2;
  order.forEach((i, rank) => {
    offsets[i][axis] = start + span * rank / (points.length - 1) - points[i][axis];
    offsets[i][cross] = line - points[i][cross];
  });
  return offsets;
}
