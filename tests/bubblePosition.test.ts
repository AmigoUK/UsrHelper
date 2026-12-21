import { describe, expect, it } from 'vitest';
import {
  BUBBLE_MARGIN,
  BUBBLE_POSITION_KEY,
  BUBBLE_SIZE,
  DEFAULT_BUBBLE_POSITION,
  CORNER_POSITIONS,
  bubbleSize,
  cornerOf,
  frameBubbleRect,
  fromPixels,
  parsePosition,
  toPixels,
} from '../lib/bubblePosition';

describe('bubblePosition', () => {
  it('exposes constants', () => {
    expect(BUBBLE_POSITION_KEY).toBe('cameraBubblePosition');
    expect(BUBBLE_SIZE).toBe(200);
    expect(BUBBLE_MARGIN).toBe(16);
    expect(DEFAULT_BUBBLE_POSITION).toEqual({ fx: 0, fy: 1 });
  });

  it('puts the default at the bottom-left corner', () => {
    expect(toPixels(DEFAULT_BUBBLE_POSITION, 1280, 800)).toEqual({ left: 16, top: 800 - 16 - 200, size: 200 });
  });

  it('puts fx 1 / fy 0 at the top-right corner', () => {
    expect(toPixels({ fx: 1, fy: 0 }, 1280, 800)).toEqual({ left: 1280 - 16 - 200, top: 16, size: 200 });
  });

  it('round-trips pixels and fractions', () => {
    const p = { fx: 0.3, fy: 0.7 };
    const px = toPixels(p, 1280, 800);
    const back = fromPixels(px.left, px.top, 1280, 800);
    expect(back.fx).toBeCloseTo(p.fx, 6);
    expect(back.fy).toBeCloseTo(p.fy, 6);
  });

  it('clamps a drag off-screen', () => {
    expect(fromPixels(-500, 5000, 1280, 800)).toEqual({ fx: 0, fy: 1 });
  });

  it('shrinks the bubble in a small viewport and keeps it inside the margins', () => {
    expect(bubbleSize(300, 200)).toBe(80);
    const { left, top, size } = toPixels({ fx: 1, fy: 1 }, 300, 200);
    expect(left + size).toBeLessThanOrEqual(300 - 16);
    expect(top + size).toBeLessThanOrEqual(200 - 16);
  });

  it('never goes below 64 and never above 200', () => {
    expect(bubbleSize(100, 100)).toBe(64);
    expect(bubbleSize(4000, 3000)).toBe(200);
  });

  it('sits at the margin when there is no free space', () => {
    const r = toPixels({ fx: 1, fy: 1 }, 80, 80);
    expect(r.left).toBe(16);
    expect(r.top).toBe(16);
    expect(fromPixels(50, 50, 80, 80)).toEqual({ fx: 0, fy: 0 });
  });

  it('parses malformed values to the default and clamps out-of-range ones', () => {
    expect(parsePosition({ fx: 'a' })).toEqual(DEFAULT_BUBBLE_POSITION);
    expect(parsePosition(null)).toEqual(DEFAULT_BUBBLE_POSITION);
    expect(parsePosition({ fx: 2, fy: -1 })).toEqual({ fx: 1, fy: 0 });
    expect(parsePosition({ fx: NaN, fy: 0.5 })).toEqual(DEFAULT_BUBBLE_POSITION);
    expect(parsePosition({ fx: 0.25, fy: 0.5 })).toEqual({ fx: 0.25, fy: 0.5 });
  });
});

describe('corners', () => {
  it('maps every corner to its position and back', () => {
    for (const [corner, pos] of Object.entries(CORNER_POSITIONS)) {
      expect(cornerOf(pos)).toBe(corner);
    }
  });

  it('reports a dragged position as no corner', () => {
    expect(cornerOf({ fx: 0.4, fy: 1 })).toBeNull();
  });

  it('keeps the default at bottom-left', () => {
    expect(cornerOf(DEFAULT_BUBBLE_POSITION)).toBe('bottom-left');
  });
});

describe('frameBubbleRect', () => {
  it('puts bottom-left inside the margin of a 1920×1080 frame', () => {
    expect(frameBubbleRect({ fx: 0, fy: 1 }, 1920, 1080)).toEqual({ left: 22, top: 1080 - 22 - 216, size: 216 });
  });

  it('puts top-right inside the margin', () => {
    expect(frameBubbleRect({ fx: 1, fy: 0 }, 1920, 1080)).toEqual({ left: 1920 - 22 - 216, top: 22, size: 216 });
  });

  it('keeps a middle position proportional', () => {
    const r = frameBubbleRect({ fx: 0.5, fy: 0.5 }, 1000, 1000);
    expect(r.size).toBe(200);
    expect(r.left).toBe(400);
    expect(r.top).toBe(400);
  });

  it('clamps positions outside 0-1', () => {
    expect(frameBubbleRect({ fx: -3, fy: 9 }, 1000, 1000)).toEqual(frameBubbleRect({ fx: 0, fy: 1 }, 1000, 1000));
  });
});
