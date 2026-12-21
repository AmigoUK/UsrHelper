import type { CaptureSurface, CaptureTarget } from './captureTarget';
import type { ClickPathEntry, ConsoleErrorEntry } from './types';

export type CaptureMode = 'visible' | 'fullpage' | 'region';

export interface RegionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageInfo {
  scrollY: number;
  pageHeight: number;
  viewportHeight: number;
  viewportWidth: number;
  devicePixelRatio: number;
}

export interface OverlayOptions {
  ripples: boolean;
  keystrokes: boolean;
  timestamp: boolean;
}

/** popup/editor/recorder → background */
export type BackgroundMessage =
  | { type: 'captures:cleanup' }
  | { type: 'capture'; mode: CaptureMode; profileId?: string; delay?: number }
  | { type: 'capture:cancel' }
  | { type: 'recording:setOverlays'; enabled: boolean; options?: OverlayOptions }
  | { type: 'recording:queryOverlay' }
  | { type: 'recording:begin'; surface: CaptureSurface; camera: boolean }
  | { type: 'recording:countdown'; n: number; label: string }
  | { type: 'recording:end' }
  | { type: 'recording:command'; command: 'pause' | 'resume' | 'stop' | 'mute' | 'unmute' | 'mark' }
  | { type: 'camera:mayStart' }
  | { type: 'camera:failed' }
  | { type: 'camera:status'; live: boolean };

/** background → content script */
export type ContentMessage =
  | { type: 'region:select'; profileId?: string; windowId: number }
  | { type: 'page:info' }
  | { type: 'page:scrollTo'; y: number }
  | { type: 'page:prepare' }
  | { type: 'page:restore' }
  | { type: 'context:collect' }
  | { type: 'recording:overlay'; enabled: boolean; options?: OverlayOptions }
  | { type: 'recording:countdown'; n: number; label: string }
  | { type: 'recording:bubble'; show: boolean };

/** Key in chrome.storage.session. */
export const RECORDING_SESSION_KEY = 'recordingSession';

export interface RecordingSession {
  target: CaptureTarget;
  camera: boolean;
  recorderTabId: number;
  hostTabId: number | null;
  /** The host page cannot show the live camera (it forbids cameras in frames, or the bubble never arrived). */
  cameraBlocked?: boolean;
}

export interface PageContext {
  clickPath: ClickPathEntry[];
  consoleErrors: ConsoleErrorEntry[];
}

export function sendToBackground<T = unknown>(message: BackgroundMessage): Promise<T> {
  return chrome.runtime.sendMessage(message);
}

export async function sendToTab<T = unknown>(tabId: number, message: ContentMessage): Promise<T> {
  return chrome.tabs.sendMessage(tabId, message);
}

/** True for pages where content scripts and captureVisibleTab cannot run. */
export function isRestrictedUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    !/^https?:/.test(url) ||
    url.startsWith('https://chrome.google.com/webstore') ||
    url.startsWith('https://chromewebstore.google.com')
  );
}
