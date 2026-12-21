import { expect, it } from 'vitest';
import { alignBounds, groupOffsets, groupBounds, markerOffsets } from '../lib/annotations/alignment';

const marker = { x: 100, y: 200, w: 40, h: 40 };

it('matches centers of differently sized annotations', () => {
  const match = alignBounds({ x: 63, y: 161, w: 120, h: 120 }, [marker], 1);
  expect(match.x).toEqual({ offset: -3, guide: 120 });
  expect(match.y).toEqual({ offset: -1, guide: 220 });
});

it('aligns adjacent edges and opposite axes independently', () => {
  const match = alignBounds({ x: 144, y: 158, w: 80, h: 80 }, [marker], 1);
  expect(match.x).toEqual({ offset: -4, guide: 140 });
  expect(match.y).toEqual({ offset: 2, guide: 240 });
});

it('can use a different target on each axis', () => {
  const second = { ...marker, x: 600, y: 500 };
  const match = alignBounds({ ...marker, x: 102, y: 497 }, [marker, second], 1);
  expect(match.x?.guide).toBe(120);
  expect(match.y?.guide).toBe(520);
});

it('picks the closest target regardless of order', () => {
  const closer = { ...marker, x: 104 };
  for (const targets of [[marker, closer], [closer, marker]]) {
    expect(alignBounds({ ...marker, x: 103 }, targets, 1).x?.offset).toBe(1);
  }
});

it('uses five displayed pixels including the boundary', () => {
  const box = { ...marker, x: 110, y: 210.1 };
  expect(alignBounds(box, [marker], 1).x).toBeUndefined();
  expect(alignBounds(box, [marker], 2).x?.offset).toBe(-10);
  expect(alignBounds(box, [marker], 2).y).toBeUndefined();
});

it('handles exact image edges at zero and no targets', () => {
  const image = { x: 0, y: 0, w: 1280, h: 720 };
  expect(alignBounds({ ...marker, x: -3 }, [image], 1).x).toEqual({ offset: 3, guide: 0 });
  expect(alignBounds(marker, [], 1)).toEqual({ x: undefined, y: undefined });
});

const boxes = [{ x: 10, y: 20, w: 30, h: 20 }, { x: 70, y: 50, w: 10, h: 30 }];
it('measures the group including each object extent', () => {
  expect(groupBounds(boxes)).toEqual({ x: 10, y: 20, w: 70, h: 60 });
});
it.each([
  ['left', [0, 0], [-60, 0]], ['center', [20, 0], [-30, 0]], ['right', [40, 0], [0, 0]],
  ['top', [0, 0], [0, -30]], ['middle', [0, 20], [0, -15]], ['bottom', [0, 40], [0, 0]],
] as const)('aligns unequal boxes to the group %s', (mode, a, b) => {
  expect(groupOffsets(boxes, mode).map(p => [p.x, p.y])).toEqual([a, b]);
});

it.each(['x', 'y'] as const)('distributes unsorted markers along %s without renumbering', axis => {
  const cross = axis === 'x' ? 'y' : 'x';
  const points = [{ x: 40, y: 40 }, { x: 0, y: 0 }, { x: 10, y: 10 }, { x: 100, y: 100 }];
  const offsets = markerOffsets(points, axis);
  expect(offsets.map((p, i) => p[cross] + points[i][cross])).toEqual([50, 50, 50, 50]);
  expect(offsets.map((p, i) => p[axis] + points[i][axis])).toEqual([200 / 3, 0, 100 / 3, 100]);
});
it('does not collapse markers with no span or move a pair', () => {
  const points = [0, 20, 80].map(y => ({ x: 0, y }));
  expect(markerOffsets(points, 'x')).toEqual(points.map(() => ({ x: 0, y: 0 })));
  expect(markerOffsets(points.slice(1), 'y')).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
});
