import { loadLanguage, translate } from '@/lib/i18n';
import { RECORDING_SESSION_KEY } from '@/lib/messages';

const video = document.getElementById('cam') as HTMLVideoElement;
const msg = document.getElementById('msg') as HTMLDivElement;

function reportFailure(): void {
  void chrome.runtime.sendMessage({ type: 'camera:failed' }).catch(() => {});
}

/** Tells the recorder whether this page shows the live camera; when not, it burns the camera into the video. */
function reportStatus(live: boolean): void {
  void chrome.runtime.sendMessage({ type: 'camera:status', live }).catch(() => {});
}

function showUnavailable(key = 'camera.unavailable'): void {
  reportStatus(false);
  msg.textContent = translate(key);
  msg.style.display = 'flex';
  setTimeout(reportFailure, 4000);
}

/** False when the page's Permissions-Policy forbids cameras in embedded frames (e.g. Facebook). */
function pageAllowsCamera(): boolean {
  const policy = (document as Document & { featurePolicy?: { allowsFeature(name: string): boolean } })
    .featurePolicy;
  return policy ? policy.allowsFeature('camera') : true;
}

/** The camera opens only inside the tab that currently hosts a recording's bubble. */
async function mayStart(): Promise<boolean> {
  try {
    return (await chrome.runtime.sendMessage({ type: 'camera:mayStart' })) === true;
  } catch {
    return false;
  }
}

async function start(): Promise<void> {
  await loadLanguage();
  if (!(await mayStart())) {
    reportFailure(); // removes the frame if it was shown by a stale request
    return;
  }
  if (!pageAllowsCamera()) {
    showUnavailable('camera.blockedBySite');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
    });
    video.srcObject = stream;
    reportStatus(true);
    // When the recording ends or the bubble moves to another tab, this frame lets go of the
    // camera even if it was not removed (e.g. a page kept its own copy of the frame).
    const recheck = () =>
      void mayStart().then((allowed) => {
        if (allowed) return;
        for (const track of stream.getTracks()) track.stop();
        video.srcObject = null;
      });
    chrome.storage.session.onChanged.addListener((changes) => {
      if (RECORDING_SESSION_KEY in changes) recheck();
    });
    recheck(); // the session may have changed while the camera was opening
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        video.srcObject = null;
        showUnavailable();
      });
    }
  } catch {
    showUnavailable();
  }
}

void start();
