import type { BubblePosition } from './bubblePosition';
import type { Settings } from './types';

export interface OptionsState {
  desks?: import('./desk').Desks;
  settings: Settings;
  bubblePosition: BubblePosition;
}

export function snapshot(state: unknown): string {
  return JSON.stringify(state ?? null, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
  });
}

export function isDirty(saved: OptionsState, draft: OptionsState): boolean {
  return snapshot(saved) !== snapshot(draft);
}
