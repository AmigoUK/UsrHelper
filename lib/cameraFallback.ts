import type { RecordingSession } from './messages';

/**
 * True when the recorder must burn the camera into the video itself: the
 * camera is on, but no page currently shows the live bubble — the tester is on
 * a tab that cannot host it (the recorder, a browser page), or the page forbids
 * cameras in embedded frames (a Permissions-Policy such as Facebook's).
 */
export function burnsCamera(session: RecordingSession | undefined): boolean {
  if (session?.camera !== true) return false;
  return session.hostTabId === null || session.cameraBlocked === true;
}
