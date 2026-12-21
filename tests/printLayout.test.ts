import { expect, it } from 'vitest';
import { printSlices } from '../lib/printLayout';

it.each([[1, 16384], [1600, 15000], [1280, 720], [640, 1025], [1900, 1901]])(
  'prints every row exactly once for %ix%i', (w, h) => {
    let y = 0;
    const pages = printSlices(w, h);
    for (const page of pages) {
      expect(page.start).toBe(y);
      expect(page.height * page.fraction / w).toBeLessThanOrEqual(1);
      y += page.height;
    }
    expect(y).toBe(h);
    expect(pages.length).toBeLessThanOrEqual(19);
  });
