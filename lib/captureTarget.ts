import { isRestrictedUrl } from './messages';

export type CaptureSurface = 'browser' | 'window' | 'monitor';

export interface CaptureTarget {
  surface: CaptureSurface;
  tabId?: number;
  windowId?: number;
}

export interface ActiveTab {
  tabId: number;
  windowId: number;
  url?: string;
}

function usable(active: ActiveTab | null, recorderTabId: number): active is ActiveTab {
  return active !== null && active.tabId !== recorderTabId && !isRestrictedUrl(active.url);
}

/** What is being captured, derived from the tab Chrome switched to after the picker. */
export function targetFromActive(
  surface: CaptureSurface,
  active: ActiveTab | null,
  recorderTabId: number,
): CaptureTarget {
  const target: CaptureTarget = { surface };
  if (active) target.windowId = active.windowId;
  if (usable(active, recorderTabId)) target.tabId = active.tabId;
  return target;
}

/** Which tab should host page overlays now: a tab id, null (nothing) or 'keep' (leave as is). */
export function hostTabFor(
  target: CaptureTarget,
  active: ActiveTab | null,
  recorderTabId: number,
): number | null | 'keep' {
  if (target.surface === 'browser' || active === null) return 'keep';
  if (target.surface === 'window' && active.windowId !== target.windowId) return 'keep';
  return usable(active, recorderTabId) ? active.tabId : null;
}
