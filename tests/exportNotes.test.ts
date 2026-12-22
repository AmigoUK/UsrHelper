import { expect, it } from 'vitest';
import { exportNotes } from '../lib/annotations/render';
import type { Annotation } from '../lib/annotations/model';

const ctx = { canvas: { width: 1000, height: 800 }, save() {}, restore() {},
  measureText: (s: string) => ({ width: s.length * 8 }) } as unknown as CanvasRenderingContext2D;
const notes = [{ kind: 'note', text: 'private', x: 100, y: 100 },
  { kind: 'note', text: 'public', x: 500, y: 300 }] as Annotation[];
it.each([[99, 1, 2], [99, 1.1, 1], [101, 5, 1], [101, 0, 2]])('mask x=%i width=%f', (x, w, count) => {
  const mask = { kind: 'redact', x, y: 105, w, h: 2 } as Annotation;
  const output = exportNotes(ctx, [...notes, mask]);
  expect(output.length).toBe(count);
  expect(output.at(-1)).toEqual({ index: 2, text: 'public' });
  expect(exportNotes(ctx, notes)[0].text).toBe('private');
});
