import { describe, expect, it } from 'vitest';
import {
  BUBBLE_MARGIN,
  BUBBLE_POSITION_KEY,
  BUBBLE_SIZE,
  DEFAULT_BUBBLE_POSITION,
  bubbleSize,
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
