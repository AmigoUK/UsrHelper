import { filterReportContext } from '@/lib/reportContext';
import { profileForUrl } from '@/lib/profiles';
import { loadSettings } from '@/lib/storage';
import { cleanupCaptures, deleteCapture, putCapture, releaseCapture } from '@/lib/captureStore';
import type { CaptureSurface } from '@/lib/captureTarget';
import { hostTabFor, targetFromActive } from '@/lib/captureTarget';
import type { CaptureMode, OverlayOptions, PageContext, PageInfo, RegionRect } from '@/lib/messages';
import type { RecordingSession } from '@/lib/messages';
import { isRestrictedUrl, RECORDING_SESSION_KEY, sendToTab } from '@/lib/messages';
import { RECORDING_STATE_KEY } from '@/lib/recordingState';
import { stitchPlan } from '@/lib/stitch';

const CAPTURE_INTERVAL_MS = 600; // captureVisibleTab is rate-limited to ~2/s
const SCROLL_SETTLE_MS = 350;

export default defineBackground(() => {
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command !== 'capture-visible' && command !== 'capture-region') return;
    const mode = command === 'capture-region' ? 'region' : 'visible';
    void handleCapture(mode, undefined, 0, tab ?? null).then(result => {
      if ('error' in result && result.error !== 'pending') return chrome.storage.session.set({ captureFailed: true });
    }).catch(() => chrome.storage.session.set({ captureFailed: true }));
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === 'captures:cleanup') {
      loadSettings().then(settings => cleanupCaptures(settings.captureRetentionDays))
        .then(() => sendResponse({ ok: true }))
        .catch(error => { console.error(error); sendResponse({ ok: false }); });
      return true;
    }
    if (message?.type === 'capture:cancel') {
      timer?.abort();
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'capture') {
      handleCapture(message.mode as CaptureMode, message.profileId, message.delay)
        .then(sendResponse)
        .catch(async () => {
          await chrome.storage.session.set({ captureFailed: true });
          sendResponse({ error: 'cancelled' });
        });
      return true;
    }
    if (message?.type === 'region:done' && sender.tab?.id) {
      handleRegionDone(sender.tab.id, sender.documentId, message.windowId, message.rect, message.dpr, message.profileId)
        .catch(() => chrome.storage.session.set({ captureFailed: true }));
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'recording:setOverlays') {
      setRecordingOverlays(message.enabled as boolean, message.options as OverlayOptions | undefined)
        .then(() => sendResponse({ ok: true }))
        .catch((error) => sendResponse({ error: String(error) }));
      return true;
    }
    if (message?.type === 'recording:queryOverlay') {
      chrome.storage.session
        .get('recordingOverlay')
        .then(async (stored) => {
          const bubble = isBubbleHost(await readSession(), sender.tab?.id);
          sendResponse({ ...(stored.recordingOverlay ?? { enabled: false }), bubble });
        })
        .catch(() => sendResponse({ enabled: false, bubble: false }));
      return true;
    }
    if (message?.type === 'recording:begin' && sender.tab?.id !== undefined) {
      beginRecording(message.surface as CaptureSurface, message.camera as boolean, sender.tab.id)
        .then((tabId) => sendResponse({ tabId }))
        .catch(() => sendResponse({ tabId: null }));
      return true;
    }
    if (message?.type === 'recording:countdown') {
      relayCountdown(message.n as number, message.label as string).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (message?.type === 'camera:mayStart') {
      readSession()
        .then((session) => sendResponse(isBubbleHost(session, sender.tab?.id)))
        .catch(() => sendResponse(false));
      return true;
    }
    if (message?.type === 'camera:status' && sender.tab?.id !== undefined) {
      setCameraBlocked(sender.tab.id, message.live !== true).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (message?.type === 'camera:failed' && sender.tab?.id !== undefined) {
      void sendBubble(sender.tab.id, false);
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === 'recording:end') {
      endRecording().then(() => sendResponse({ ok: true }));
      return true;
    }
  });

  chrome.tabs.onActivated.addListener((info) => {
    enqueueFollow(async () => {
      const tab = await chrome.tabs.get(info.tabId).catch(() => null);
      if (!tab) return;
      await follow({ tabId: info.tabId, windowId: info.windowId, url: tab.url });
    });
  });

  // A tab activated while it was blank (a new tab) could not host the bubble; once it
  // navigates to a page, it can.
  chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
    if (!tab.active || (info.url === undefined && info.status !== 'complete')) return;
    enqueueFollow(async () => {
      const session = await readSession();
      if (session?.camera !== true) return;
      const [focused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (focused?.id !== tabId) return;
      await follow({ tabId, windowId: tab.windowId, url: tab.url });
    });
  });

  chrome.windows.onFocusChanged.addListener((windowId) => {
    enqueueFollow(async () => {
      if (windowId === chrome.windows.WINDOW_ID_NONE) return follow(null);
      const [tab] = await chrome.tabs.query({ active: true, windowId });
      if (tab?.id === undefined) return;
      await follow({ tabId: tab.id, windowId: tab.windowId, url: tab.url });
    });
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void discardEditorCapture(tabId).catch(console.error);
    void (async () => {
      const session = await readSession();
      if (session?.recorderTabId !== tabId) return;
      await endRecording();
      await chrome.storage.session.remove(RECORDING_STATE_KEY);
      await setRecordingOverlays(false).catch(() => {});
    })();
  });
});

async function readSession(): Promise<RecordingSession | undefined> {
  const stored = await chrome.storage.session.get(RECORDING_SESSION_KEY);
  return stored[RECORDING_SESSION_KEY] as RecordingSession | undefined;
}

/** Records whether the host tab shows the live camera; the recorder burns it in when not. */
function setCameraBlocked(tabId: number, blocked: boolean): Promise<void> {
  return serialized(async () => {
    const session = await readSession();
    // A stale frame (an earlier host, or a page left behind) must not change the current state.
    if (!isBubbleHost(session, tabId) || (session!.cameraBlocked === true) === blocked) return;
    await chrome.storage.session.set({ [RECORDING_SESSION_KEY]: { ...session!, cameraBlocked: blocked } });
  }).catch(() => {});
}

/** True when this tab hosts the camera bubble of the running recording. */
function isBubbleHost(session: RecordingSession | undefined, tabId: number | undefined): boolean {
  return session?.camera === true && tabId !== undefined && tabId === session.hostTabId;
}

async function activeOfLastFocusedWindow() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab?.id !== undefined
    ? { tabId: tab.id, windowId: tab.windowId, url: tab.url }
    : null;
}

/** Chrome moves focus to the captured tab/window asynchronously after the picker. */
function waitForActivation(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      chrome.tabs.onActivated.removeListener(done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    chrome.tabs.onActivated.addListener(done);
  });
}

async function beginRecording(
  surface: CaptureSurface,
  camera: boolean,
  recorderTabId: number,
): Promise<number | null> {
  let active = await activeOfLastFocusedWindow();
  if (active?.tabId === recorderTabId) {
    await waitForActivation(1000);
    active = await activeOfLastFocusedWindow();
  }
  const target = targetFromActive(surface, active, recorderTabId);
  const hostTabId = target.tabId ?? null;
  const session: RecordingSession = { target, camera, recorderTabId, hostTabId };
  await serialized(() => chrome.storage.session.set({ [RECORDING_SESSION_KEY]: session }));
  if (hostTabId !== null) {
    await ensureContentScript(hostTabId).catch(() => {});
    if (camera && (await sendBubble(hostTabId, true)) === 'failed') await setCameraBlocked(hostTabId, true);
  }
  return hostTabId;
}

let followChain: Promise<void> = Promise.resolve();

/** Runs follow handlers one after another so session reads and writes cannot interleave. */
function enqueueFollow(job: () => Promise<void>): void {
  void serialized(job).catch(() => {});
}

/** Queues a job on the shared chain and resolves with its result. */
function serialized<T>(job: () => Promise<T>): Promise<T> {
  const run = followChain.then(job);
  followChain = run.then(() => {}, () => {});
  return run;
}

/** Moves the camera bubble to the tab the tester is now looking at. */
async function follow(active: { tabId: number; windowId: number; url?: string } | null): Promise<void> {
  const session = await readSession();
  if (!session || session.camera !== true) return;
  const next = hostTabFor(session.target, active, session.recorderTabId);
  if (next === 'keep' || next === session.hostTabId) return;
  const previous = session.hostTabId;
  if (previous !== null) await sendBubble(previous, false);
  // The hide above can take a while; the session may have ended or been replaced meanwhile.
  const current = await readSession();
  if (!current || current.camera !== true || current.recorderTabId !== session.recorderTabId) return;
  // A new host starts out trusted: its frame reports within a moment if the page blocks the camera.
  await chrome.storage.session.set({
    [RECORDING_SESSION_KEY]: { ...current, hostTabId: next, cameraBlocked: false },
  });
  if (next !== null && (await sendBubble(next, true, true)) === 'failed') {
    // follow() already runs on the serialized chain: write directly instead of queueing behind ourselves.
    const latest = await readSession();
    if (isBubbleHost(latest, next)) {
      await chrome.storage.session.set({ [RECORDING_SESSION_KEY]: { ...latest!, cameraBlocked: true } });
    }
  }
}

/**
 * Shows or hides the bubble on one tab; bounded so a frozen tab cannot stall callers.
 * 'skipped': the tab no longer hosts the recording. 'failed': the page could not be
 * reached in time (no content script there, or it is frozen).
 */
async function sendBubble(
  tabId: number,
  show: boolean,
  ensure = false,
): Promise<'sent' | 'skipped' | 'failed'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'failed'>((resolve) => {
    timer = setTimeout(() => resolve('failed'), RELAY_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      (async (): Promise<'sent' | 'skipped'> => {
        if (ensure) await ensureContentScript(tabId);
        // Injection can outlive the timeout: by now the recording may have ended or moved on.
        if (show && !isBubbleHost(await readSession(), tabId)) return 'skipped';
        await sendToTab(tabId, { type: 'recording:bubble', show });
        return 'sent';
      })(),
      timeout,
    ]);
  } catch {
    return 'failed'; // tab gone or unreachable
  } finally {
    clearTimeout(timer);
  }
}

async function hideBubbleEverywhere(): Promise<void> {
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  await Promise.allSettled(tabs.map((tab) => (tab.id !== undefined ? sendBubble(tab.id, false) : undefined)));
}

const RELAY_TIMEOUT_MS = 1000;

/** Sends the countdown to the host tab; a hidden or frozen tab must not stall the caller. */
async function sendCountdown(hostTabId: number, n: number, label: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, RELAY_TIMEOUT_MS);
  });
  try {
    await Promise.race([sendToTab(hostTabId, { type: 'recording:countdown', n, label }), timeout]);
  } catch {
    // host tab gone or unreachable: the recorder carries on without it
  } finally {
    clearTimeout(timer);
  }
}

async function relayCountdown(n: number, label: string): Promise<void> {
  const session = await readSession();
  if (session?.hostTabId == null) return;
  await sendCountdown(session.hostTabId, n, label);
}

async function endRecording(): Promise<void> {
  const session = await serialized(async () => {
    const stored = await readSession();
    await chrome.storage.session.remove(RECORDING_SESSION_KEY);
    return stored;
  });
  await chrome.action.setBadgeText({ text: '' });
  if (session?.hostTabId != null) await sendCountdown(session.hostTabId, 0, ''); // best effort
  if (session?.camera === true) await hideBubbleEverywhere().catch(() => {});
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function ensureContentScript(tabId: number): Promise<void> {
  try {
    await sendToTab(tabId, { type: 'page:info' });
    return;
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content-scripts/content.js'],
    });
  }
}

// A visible-tab capture targets a window, not a tab. Remember even brief switches
// and address content messages to the original document across reloads.
class CaptureSource {
  private invalid = false;
  private documentId?: string;
  constructor(readonly id: number, readonly windowId: number, readonly url: string | undefined) {}
  private activated = (event: { tabId: number; windowId: number }) => {
    if (event.windowId === this.windowId && event.tabId !== this.id) this.invalid = true;
  };
  private changed = (id: number, info: { status?: string; url?: string }) => {
    if (id === this.id && (info.status === 'loading' || info.url)) this.invalid = true;
  };
  private detached = (id: number) => { if (id === this.id) this.invalid = true; };

  async run<T>(work: () => Promise<T>, documentId?: string) {
    chrome.tabs.onActivated.addListener(this.activated);
    chrome.tabs.onUpdated.addListener(this.changed);
    chrome.tabs.onDetached.addListener(this.detached);
    try {
      this.documentId = documentId;
      await this.check();
      await ensureContentScript(this.id);
      await this.check();
      return await work();
    } finally {
      chrome.tabs.onActivated.removeListener(this.activated);
      chrome.tabs.onUpdated.removeListener(this.changed);
      chrome.tabs.onDetached.removeListener(this.detached);
    }
  }

  async check() {
    if (this.invalid) throw new Error('Source changed');
    const [tab, [frame]] = await Promise.all([
      chrome.tabs.get(this.id),
      chrome.scripting.executeScript({ target: { tabId: this.id }, func: () => location.href }),
    ]);
    if (this.invalid || !tab.active || tab.windowId !== this.windowId || tab.pendingUrl ||
        tab.url !== this.url || frame?.result !== this.url || !frame.documentId ||
        (this.documentId && this.documentId !== frame.documentId)) throw new Error('Source changed');
    this.documentId = frame.documentId;
  }

  send<T = unknown>(message: import('@/lib/messages').ContentMessage): Promise<T> {
    return chrome.tabs.sendMessage(this.id, message, { documentId: this.documentId });
  }

  async image(): Promise<Blob> {
    await this.check();
    const dataUrl = await chrome.tabs.captureVisibleTab(this.windowId, { format: 'png' });
    await this.check();
    return (await fetch(dataUrl)).blob();
  }
}

let timer: AbortController | undefined;

let capturing = false;

async function handleCapture(mode: CaptureMode, profileId?: string, delay = 0, commandTab?: chrome.tabs.Tab | null) {
  if (timer || capturing) return { error: 'pending' };
  capturing = true;
  try {
    return await capture(mode, profileId, delay, commandTab);
  } finally { capturing = false; }
}

async function capture(mode: CaptureMode, profileId: string | undefined, delay: number, commandTab?: chrome.tabs.Tab | null) {
  const tab = commandTab ?? await getActiveTab();
  if (!tab?.id || isRestrictedUrl(tab.url)) return { error: 'restricted' };
  const source = new CaptureSource(tab.id, tab.windowId, tab.url);
  return source.run(async () => {
    if (commandTab !== undefined) {
      if (await readSession()) return { error: 'pending' };
      profileId = profileForUrl(await loadSettings(), tab.url);
      await source.check();
    }
    if (mode === 'region') {
      await source.send({ type: 'region:select', profileId, windowId: tab.windowId });
      return { pending: true };
    }
    if (mode === 'visible' && (delay === 3 || delay === 5)) {
      if (timer) return { error: 'pending' };
      const controller = timer = new AbortController();
      try {
        await chrome.storage.session.set({ captureUntil: Date.now() + delay * 1000 });
        if (!controller.signal.aborted) await new Promise<void>(resolve => {
          const id = setTimeout(resolve, delay * 1000);
          controller.signal.addEventListener('abort', () => { clearTimeout(id); resolve(); });
        });
      } finally {
        timer = undefined;
        await chrome.storage.session.remove('captureUntil');
      }
      if (controller.signal.aborted) return { cancelled: true };
    }
    if (mode === 'visible') await openEditor(tab, source, await source.image(), mode, profileId);
    else {
      const { blob, partial } = await captureFullPage(source);
      await openEditor(tab, source, blob, mode, profileId, undefined, undefined, partial);
    }
    return { ok: true };
  });
}

async function handleRegionDone(tabId: number, documentId: string | undefined, windowId: number, rect: RegionRect | null, dpr: number, profileId?: string) {
  if (timer || capturing || await readSession()) return;
  if (!rect || rect.width < 3 || rect.height < 3 || !documentId) return;
  const tab = await chrome.tabs.get(tabId);
  const source = new CaptureSource(tabId, windowId, tab.url);
  await source.run(async () => {
    await sleep(150);
    const cropped = await cropBlob(await source.image(), {
      x: rect.x * dpr, y: rect.y * dpr, width: rect.width * dpr, height: rect.height * dpr,
    });
    await openEditor(tab, source, cropped, 'region', profileId, { x: rect.x, y: rect.y }, dpr);
  }, documentId);
}

async function cropBlob(blob: Blob, rect: RegionRect): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const width = Math.min(rect.width, bitmap.width - rect.x);
  const height = Math.min(rect.height, bitmap.height - rect.y);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, rect.x, rect.y, width, height, 0, 0, width, height);
  return canvas.convertToBlob({ type: 'image/png' });
}

async function captureFullPage(source: CaptureSource) {
  const info = await source.send<PageInfo>({ type: 'page:info' });
  const dpr = info.devicePixelRatio;
  const plan = stitchPlan(info.pageHeight, info.viewportHeight);

  const canvas = new OffscreenCanvas(
    Math.round(info.viewportWidth * dpr),
    Math.round((plan[plan.length - 1].drawY + plan[plan.length - 1].height) * dpr),
  );
  const ctx = canvas.getContext('2d')!;

  try {
    for (let i = 0; i < plan.length; i++) {
      const segment = plan[i];
      await source.send({ type: 'page:scrollTo', y: segment.scrollY });
      await sleep(i === 0 ? SCROLL_SETTLE_MS : Math.max(SCROLL_SETTLE_MS, CAPTURE_INTERVAL_MS));
      const bitmap = await createImageBitmap(await source.image());
      if (i === 0 && plan.length > 1) {
        // The top segment keeps sticky/fixed elements; hide them for the
        // remaining segments so they appear once instead of on every slice.
        await source.send({ type: 'page:prepare' });
      }
      const usedCss = segment.height;
      const srcY = bitmap.height - Math.round(usedCss * dpr);
      ctx.drawImage(
        bitmap,
        0,
        srcY,
        bitmap.width,
        Math.round(usedCss * dpr),
        0,
        Math.round(segment.drawY * dpr),
        canvas.width,
        Math.round(usedCss * dpr),
      );
    }
  } finally {
    await source.send({ type: 'page:restore' }).catch(() => {});
    await source.send({ type: 'page:scrollTo', y: info.scrollY }).catch(() => {});
  }

  const last = plan[plan.length - 1];
  const captured = last.drawY + last.height;
  return {
    blob: await canvas.convertToBlob({ type: 'image/png' }),
    partial: captured < info.pageHeight ? { captured, requested: info.pageHeight } : undefined,
  };
}

async function openEditor(
  tab: chrome.tabs.Tab,
  source: CaptureSource,
  blob: Blob,
  mode: CaptureMode,
  profileId?: string,
  regionOrigin?: { x: number; y: number },
  dpr?: number,
  partial?: import('@/lib/captureStore').CaptureRecord['partial'],
): Promise<void> {
  const settings = await loadSettings().catch(() => null);
  const context = filterReportContext(settings, await source.send<PageContext>({ type: 'context:collect' }));
  let devicePixelRatio = dpr ?? 1;
  if (!dpr) {
    try {
      const info = await source.send<PageInfo>({ type: 'page:info' });
      devicePixelRatio = info.devicePixelRatio;
    } catch {
      devicePixelRatio = 1;
    }
  }
  const id = crypto.randomUUID();
  await source.check();
  await putCapture({
    partial,
    profileId,
    id,
    blob,
    pageUrl: tab.url ?? '',
    pageTitle: tab.title ?? '',
    capturedAt: new Date().toISOString(),
    clickPath: context.clickPath,
    consoleErrors: context.consoleErrors,
    mode,
    regionOrigin,
    devicePixelRatio,
  });
  await source.check().catch(async error => { await deleteCapture(id); throw error; });
  const editor = await chrome.tabs.create({ url: chrome.runtime.getURL(`/editor.html?id=${id}`) })
    .catch(async error => {
      await deleteCapture(id);
      throw error;
    });
  if (editor.id !== undefined) {
    // Session storage survives worker suspension. Reloading an editor keeps its tab ID.
    await chrome.storage.session.set({ [`editorCapture:${editor.id}`]: id });
  }
}

async function discardEditorCapture(tabId: number) {
  const key = `editorCapture:${tabId}`;
  const id = (await chrome.storage.session.get(key))[key];
  if (typeof id !== 'string') return;
  await chrome.storage.session.remove(key);
  if (!id.startsWith('draft-')) await releaseCapture(id, tabId);
}

/** Enables/disables recording overlays on every open http(s) tab. */
async function setRecordingOverlays(enabled: boolean, options?: OverlayOptions): Promise<void> {
  await chrome.storage.session.set({ recordingOverlay: { enabled, options } });
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  await Promise.allSettled(
    tabs.map(async (tab) => {
      if (!tab.id) return;
      await ensureContentScript(tab.id);
      await sendToTab(tab.id, { type: 'recording:overlay', enabled, options });
    }),
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
