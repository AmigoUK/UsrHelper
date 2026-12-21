import { expect, it } from 'vitest';
import { alignBounds } from '../lib/annotations/alignment';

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
