import { confirmAttachments } from '@/lib/limits';
import { checkedJSON, explainLimit, ReportLimit } from '@/lib/exportCheck';
import { ProjectQuestions } from '@/components/ProjectQuestions';
import { withAnswers, type Answer } from '@/lib/questions';
import { exportDescription } from '@/lib/reportTemplate';
import { checkedRecipient } from '@/lib/recipient';
import { ReportFields } from '@/components/ReportFields';
import { reportAnswers, type Answers } from '@/lib/reportFields';
import { useReportGuard } from '@/lib/reportGuard';
import { Review } from '@/components/Review';
import { reviewed, type Exclusions } from '@/lib/reportContext';
import { Attachments } from '@/components/Attachments';
import { ReportDescription } from '@/components/ReportDescription';
import { recipientFingerprint, resolveProfile, reporterFor } from '@/lib/profiles';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { buildBaseName, clipFilename, companionFilename } from '@/lib/filenames';
import { AppVersion } from '@/components/AppVersion';
import { useT } from '@/lib/i18n';
import { manualMail } from '@/lib/mailFallback';
import { mailSummary, buildMailtoUrl, buildReportBody } from '@/lib/mailto';
import { buildMarkdownReport } from '@/lib/markdownReport';
import { copyText } from '@/lib/clipboard';
import { collectEnvironment, extensionVersion } from '@/lib/metadata';
import type { CaptureSurface } from '@/lib/captureTarget';
import { forgetRecording, markRecorderOpen, rememberClip } from '@/lib/clipRecovery';
import { audioLabel, displayOptions, recordingAudio, tabTrack, type TabAudio } from '@/lib/tabAudio';
import { ClipWrites } from '@/lib/clipWrites';
import { ClipRecorder, composeStreams, type ComposedStream } from '@/lib/recording';
import {
  RECORDING_SESSION_KEY,
  sendToBackground,
  type BackgroundMessage,
  type RecordingSession,
} from '@/lib/messages';
import { BUBBLE_POSITION_KEY, parsePosition } from '@/lib/bubblePosition';
import { burnsCamera } from '@/lib/cameraFallback';
import {
  badgeFor,
  formatElapsed,
  RECORDING_STATE_KEY,
  micFailure,
  type MicStatus,
  type RecordingPhase,
  type RecordingState,
} from '@/lib/recordingState';
import { available, saveBlob, saveJson, type SavedFile } from '@/lib/save';
import { addHistoryEntry, loadSettings, newId } from '@/lib/storage';
import type { ProjectProfile, ReportMetadata, Settings } from '@/lib/types';

type Phase = 'setup' | 'countdown' | 'recording' | 'saving' | 'failed' | 'done' | 'error';

export function RecorderApp() {
  const { t } = useT();
  const [phase, setPhase] = useState<Phase>('setup');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [profile, setProfile] = useState<ProjectProfile | null>(null);
  const [mic, setMic] = useState<MicStatus>('pending');
  const [muted, setMuted] = useState(false);
  const micRef = useRef<MicStatus>('pending');
  const micRequest = useRef(0);
  const micStream = useRef<MediaStream | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [shareAudio, setShareAudio] = useState(false);
  const [tabAudio, setTabAudio] = useState<TabAudio>('off');
  const tabAudioRef = useRef<TabAudio>('off');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  /** The camera is burned into the video because no page shows the live bubble right now. */
  const [cameraBurned, setCameraBurned] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [moments, setMoments] = useState<import('@/lib/types').Moment[]>([]);
  function mark() {
    const moment = recorderRef.current?.moment();
    if (moment) setMoments(items => [...items, moment]);
  }
  const [clipIndex, setClipIndex] = useState(1);
  const [paused, setPaused] = useState(false);
  const [responses, setResponses] = useState<Answer[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [description, setDescription] = useState('');
  const [savedJson, setSavedJson] = useState<SavedFile>();
  const [omit, setOmit] = useState<Exclusions>({});
  const [savedFiles, setSavedFiles] = useState<SavedFile[]>([]);
  const [limitHit, setLimitHit] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Set only when the clipboard refused the write — holds the text to copy by hand. */
  const [copyFallback, setCopyFallback] = useState<string | null>(null);

  /** The fallback box exists to be copied, so it opens ready for Ctrl/Cmd+C. */
  const selectAll = useCallback((el: HTMLTextAreaElement | null) => {
    el?.focus();
    el?.select();
  }, []);

  const recorderRef = useRef<ClipRecorder | null>(null);
  const streamsRef = useRef<{ display?: MediaStream; audioStop?: () => void; compositorStop?: () => void }>({});
  const recoveryId = useRef('');
  const writesRef = useRef<ClipWrites | null>(null);
  const [failedClips, setFailedClips] = useState<number[]>([]);
  const baseNameRef = useRef('');
  const startedAtRef = useRef('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  /** Mirrors `phase` for callbacks that outlive the render they were created in. */
  const phaseRef = useRef<Phase>('setup');
  const stateRef = useRef<RecordingState | null>(null);
  const tickWorkerRef = useRef<Worker | null>(null);
  const blinkRef = useRef({ on: true, ticks: 0 });
  const lastPausedRef = useRef(false);
  const tabIdRef = useRef<number | null>(null);
  const countdownAbortedRef = useRef(false);
  /** Fallback camera: burned into the video by the compositor while no page can show the bubble. */
  const burnRef = useRef<{
    composed?: ComposedStream;
    camera?: MediaStream;
    on: boolean;
    chain: Promise<void>;
    listener?: (changes: Record<string, chrome.storage.StorageChange>) => void;
  }>({ on: false, chain: Promise.resolve() });
  const handlersRef = useRef<{ stop: () => void; pause: () => void; resume: () => void }>({
    stop: () => {},
    pause: () => {},
    resume: () => {},
  });
  handlersRef.current = {
    stop: () => void stopRecording(),
    pause: () => recorderRef.current?.pause(),
    resume: () => recorderRef.current?.resume(),
  };

  function enterPhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function applyBadge() {
    const { text, color } = badgeFor(stateRef.current, blinkRef.current.on);
    void chrome.action.setBadgeText({ text }).catch(() => {});
    if (text) void chrome.action.setBadgeBackgroundColor({ color }).catch(() => {});
  }

  /** Publish a new recording state to storage.session and refresh the badge. */
  function publishState(next: RecordingPhase, elapsedMs: number) {
    const tabId = tabIdRef.current;
    if (tabId === null) return;
    const state: RecordingState = { mic: micRef.current, micMuted: stateRef.current?.micMuted ?? false, tabAudio: tabAudioRef.current, phase: next, elapsedMs, updatedAt: Date.now(), recorderTabId: tabId };
    stateRef.current = state;
    void chrome.storage.session.set({ [RECORDING_STATE_KEY]: state }).catch(() => {});
    applyBadge();
  }

  function clearRecordingState() {
    stateRef.current = null;
    tickWorkerRef.current?.postMessage({ type: 'stop' });
    tickWorkerRef.current?.terminate();
    tickWorkerRef.current = null;
    void chrome.storage.session.remove(RECORDING_STATE_KEY).catch(() => {});
    void chrome.action.setBadgeText({ text: '' }).catch(() => {});
  }

  function startBadgeClock() {
    blinkRef.current = { on: true, ticks: 0 };
    const worker = new Worker(chrome.runtime.getURL('/tick-worker.js'));
    worker.onmessage = () => {
      const blink = blinkRef.current;
      blink.ticks++;
      if (blink.ticks % 2 === 0) {
        blink.on = !blink.on;
        applyBadge();
      }
    };
    worker.postMessage({ type: 'start' });
    tickWorkerRef.current = worker;
  }

  /** After a recording ends, bring this tab and its window back to the front. */
  async function focusSelf() {
    try {
      const tab = await chrome.tabs.getCurrent();
      if (!tab?.id) return;
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    } catch {
      // Focusing is a courtesy; the recording is already safe.
    }
  }

  useEffect(() => {
    const onMessage = (message: BackgroundMessage) => {
      if (message?.type !== 'recording:command') return;
      const h = handlersRef.current;
      if (message.command === 'mark') mark();
      else if (message.command === 'mute' || message.command === 'unmute') setMicMuted(message.command === 'mute');
      else if (message.command === 'stop') h.stop();
      else if (message.command === 'pause') h.pause();
      else if (message.command === 'resume') h.resume();
    };
    chrome.runtime.onMessage.addListener(onMessage);
    // The tab can be closed mid-recording; do not leave the badge or state behind.
    const onPageHide = () => clearRecordingState();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      chrome.runtime.onMessage.removeListener(onMessage);
      window.removeEventListener('pagehide', onPageHide);
      clearRecordingState();
    };
  }, []);

  // Grant the camera to the extension origin once, so the on-page bubble does not prompt per site.
  useEffect(() => {
    if (!cameraOn) {
      setCameraDenied(false);
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (!cancelled) setCameraDenied(false);
      })
      .catch(() => {
        if (!cancelled) setCameraDenied(true);
      });
    return () => {
      cancelled = true;
    };
  }, [cameraOn]);

  useEffect(() => {
    void loadSettings().then((s) => {
      setSettings(s);
      setCameraOn(s.showCameraBubble);
      const p = resolveProfile(s, new URLSearchParams(location.search).get('profile'));
      setProfile(p);
      setOmit({ reporter: !!p.privacy?.includes('reporter') });
      if (p.descriptionTemplate) setDescription(p.descriptionTemplate);
    });
    void initMicrophone();
    return () => cleanupStreams();
  }, []);

  function updateTabAudio(status: TabAudio) {
    tabAudioRef.current = status;
    setTabAudio(status);
    const current = stateRef.current;
    if (current && current.tabAudio !== status) {
      stateRef.current = { ...current, tabAudio: status };
      void chrome.storage.session.set({ [RECORDING_STATE_KEY]: stateRef.current }).catch(() => {});
    }
  }

  function setMicMuted(value: boolean) {
    const current = stateRef.current;
    const track = micStream.current?.getAudioTracks()[0];
    if (!current || current.phase === 'countdown' || current.mic !== 'ready' || track?.readyState !== 'live') return;
    track.enabled = !value;
    setMuted(value);
    stateRef.current = { ...current, micMuted: value };
    void chrome.storage.session.set({ [RECORDING_STATE_KEY]: stateRef.current }).catch(console.error);
  }

  function updateMic(status: MicStatus) {
    micRef.current = status;
    setMic(status);
    if (status !== 'ready') setMicLevel(0);
    const current = stateRef.current;
    if (current && current.mic !== status) {
      // Preserve the timer baseline when a device changes during recording.
      stateRef.current = { ...current, mic: status };
      void chrome.storage.session.set({ [RECORDING_STATE_KEY]: stateRef.current }).catch(() => {});
    }
  }

  async function initMicrophone() {
    const request = ++micRequest.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      if (request === micRequest.current && micRef.current === 'pending') updateMic(micFailure((err as DOMException)?.name));
      return;
    }
    const track = stream.getAudioTracks()[0];
    if (request !== micRequest.current || micRef.current !== 'pending' || !track || track.readyState === 'ended') {
      stream.getTracks().forEach(t => t.stop());
      if (request === micRequest.current && micRef.current === 'pending') updateMic('none');
      return;
    }
    micStream.current = stream;
    const sync = () => {
      if (micStream.current !== stream) return;
      if (track.readyState === 'ended') {
        releaseMicrophone();
        updateMic('lost');
      } else {
        updateMic(track.muted ? 'muted' : 'ready');
      }
    };
    track.addEventListener('mute', sync);
    track.addEventListener('unmute', sync);
    track.addEventListener('ended', sync);
    sync();
    try {
      attachLevelMeter(stream);
    } catch {
      // The recording can still use the input if Web Audio cannot analyze it.
      void audioCtxRef.current?.close();
      audioCtxRef.current = null;
    }
  }

  function releaseMicrophone() {
    const stream = micStream.current;
    micStream.current = null;
    stream?.getTracks().forEach(t => t.stop());
    void audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }

  function attachLevelMeter(stream: MediaStream) {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const loop = () => {
      if (audioCtxRef.current !== ctx) return;
      analyser.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
      setMicLevel(Math.min(100, Math.round((peak / 64) * 100)));
      requestAnimationFrame(loop);
    };
    loop();
  }

  /** Turns the burned-in camera on or off to match the recording session. Calls run one at a time. */
  function syncBurnedCamera() {
    const burn = burnRef.current;
    const job = async () => {
      const composed = burn.composed;
      if (!composed?.composited) return;
      const stored = await chrome.storage.session.get(RECORDING_SESSION_KEY).catch(() => ({}));
      const want = burnsCamera((stored as Record<string, RecordingSession | undefined>)[RECORDING_SESSION_KEY]);
      if (want === burn.on) return;
      if (!want) {
        burn.on = false;
        composed.setCamera(null);
        setCameraBurned(false);
        return;
      }
      if (!burn.camera) {
        burn.camera = await navigator.mediaDevices
          .getUserMedia({ video: { width: 640, height: 480 } })
          .catch(() => undefined);
        // The recording may have ended while the camera was opening.
        if (burn.composed !== composed) {
          burn.camera?.getTracks().forEach((tr) => tr.stop());
          burn.camera = undefined;
          return;
        }
        // A camera that goes away mid-recording (unplugged, taken by another app) is dropped,
        // so the next sync opens it again instead of burning in its last frame.
        const opened = burn.camera;
        opened?.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (burn.camera !== opened) return;
          burn.camera = undefined;
          if (burn.on) {
            burn.on = false;
            burn.composed?.setCamera(null);
            setCameraBurned(false);
          }
          syncBurnedCamera();
        });
      }
      const track = burn.camera?.getVideoTracks()[0];
      if (!track || track.readyState === 'ended') return;
      const position = parsePosition(
        (await chrome.storage.local.get(BUBBLE_POSITION_KEY).catch(() => ({})))[BUBBLE_POSITION_KEY as never],
      );
      // Released (recording ended or aborted) or the camera ended during the read above.
      if (burn.composed !== composed || (track.readyState as MediaStreamTrackState) === 'ended') return;
      burn.on = true;
      composed.setCamera(track, position);
      setCameraBurned(true);
    };
    // One failed step must not stop every later toggle.
    burn.chain = burn.chain.then(job).catch((err) => console.error('burned camera', err));
  }

  function startBurnedCamera(composed: ComposedStream) {
    const burn = burnRef.current;
    burn.composed = composed;
    burn.listener = (changes) => {
      if (RECORDING_SESSION_KEY in changes) syncBurnedCamera();
    };
    chrome.storage.session.onChanged.addListener(burn.listener);
    syncBurnedCamera();
  }

  function releaseBurnedCamera() {
    const burn = burnRef.current;
    if (burn.listener) chrome.storage.session.onChanged.removeListener(burn.listener);
    burn.composed = undefined; // a sync still opening the camera sees this and lets it go
    burn.camera?.getTracks().forEach((tr) => tr.stop());
    burnRef.current = { on: false, chain: Promise.resolve() };
    setCameraBurned(false);
  }

  function cleanupStreams() {
    releaseBurnedCamera();
    streamsRef.current.audioStop?.();
    streamsRef.current.compositorStop?.();
    streamsRef.current.display?.getTracks().forEach((t) => t.stop());
    if (micRef.current === 'pending') micRef.current = 'skipped';
    releaseMicrophone();
    void chrome.runtime.sendMessage({ type: 'recording:setOverlays', enabled: false }).catch(() => {});
  }

  async function begin() {
    if (!settings || !profile || micRef.current === 'pending') return;
    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia(displayOptions(shareAudio));
    } catch {
      setErrorKey('recorder.screenDenied');
      enterPhase('error');
      return;
    }
    const tab = tabTrack(display, shareAudio);
    if (shareAudio && !tab) {
      display.getTracks().forEach(track => track.stop());
      setErrorKey('recorder.tab.missing');
      enterPhase('error');
      return;
    }
    streamsRef.current.display = display;
    if (tab) {
      const sync = () => {
        if (streamsRef.current.display !== display) return;
        updateTabAudio(tab.readyState === 'ended' ? 'ended' : tab.muted ? 'muted' : 'live');
      };
      tab.addEventListener('ended', sync);
      tab.addEventListener('mute', sync);
      tab.addEventListener('unmute', sync);
      sync();
    }
    const displayTrack = display.getVideoTracks()[0];
    const surface = (displayTrack.getSettings().displaySurface ?? 'monitor') as CaptureSurface;
    countdownAbortedRef.current = false;
    displayTrack.addEventListener('ended', () => {
      // Before the recorder exists there is nothing to stop: flag the countdown instead.
      if (recorderRef.current) void stopRecording();
      else countdownAbortedRef.current = true;
    });
    tabIdRef.current = (await chrome.tabs.getCurrent())?.id ?? null;
    await sendToBackground({ type: 'recording:begin', surface, camera: cameraOn }).catch(() => {});

    // Countdown 3-2-1 before recording starts.
    enterPhase('countdown');
    publishState('countdown', 0);
    for (let n = 3; n > 0 && !countdownAbortedRef.current; n--) {
      setCountdown(n);
      void sendToBackground({ type: 'recording:countdown', n, label: t('recorder.countdown', { n }) }).catch(() => {});
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (!countdownAbortedRef.current) {
      await sendToBackground({ type: 'recording:countdown', n: 0, label: '' }).catch(() => {});
    }
    if (countdownAbortedRef.current) {
      await abortCountdown();
      return;
    }

    // Under screen capture this panel is on screen: blank the countdown digit and let it
    // repaint (two frames) so "1" is not in the first recorded frames. A hidden tab (tab
    // capture) is not recorded and fires no rAF and throttles timers, so skip the wait there;
    // the 100 ms race bounds it if the tab hides meanwhile.
    setCountdown(0);
    if (document.visibilityState === 'visible') {
      await Promise.race([
        new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        new Promise<void>((r) => setTimeout(r, 100)),
      ]);
    }
    const input = micStream.current?.getAudioTracks().find(track => track.readyState === 'live');
    let audioTracks: MediaStreamTrack[];
    try {
      if (tab?.readyState === 'ended') throw new Error('Tab track ended');
      const audio = await recordingAudio(input, tab);
      streamsRef.current.audioStop = audio.stop;
      audioTracks = audio.tracks;
    } catch {
      await abortCountdown();
      setErrorKey('recorder.tab.failed');
      enterPhase('error');
      return;
    }
    let recordedStream: MediaStream;
    // With the camera on, the compositor runs even without the timestamp: it burns the
    // camera in whenever no page can show the live bubble (e.g. Facebook forbids it).
    if (settings.showTimestampOverlay || cameraOn) {
      const composed = composeStreams(display, audioTracks, {
        timestamp: settings.showTimestampOverlay,
      });
      recordedStream = composed.stream;
      streamsRef.current.compositorStop = composed.stop;
      if (cameraOn) startBurnedCamera(composed);
    } else {
      recordedStream = new MediaStream([...display.getVideoTracks(), ...audioTracks]);
    }

    await chrome.runtime
      .sendMessage({
        type: 'recording:setOverlays',
        enabled: true,
        options: {
          ripples: settings.showRipples,
          keystrokes: settings.showKeystrokes,
          timestamp: false, // burned in by the compositor instead
        },
      })
      .catch(() => {});

    // The share may have ended during the round trip above; recording an ended track never auto-stops.
    if (countdownAbortedRef.current) {
      await abortCountdown();
      return;
    }

    const now = new Date();
    baseNameRef.current = buildBaseName(now);
    startedAtRef.current = now.toISOString();
    const id = newId();
    recoveryId.current = id;
    markRecorderOpen(id);
    const writes = new ClipWrites(async (blob, index) => {
      const file = await saveBlob(blob, profile.subfolder, clipFilename(baseNameRef.current, index));
      await rememberClip(id, startedAtRef.current, index, file);
      return file;
    });
    writesRef.current = writes;

    const recorder = new ClipRecorder(recordedStream, {
      clipMs: profile.clipMinutes * 60_000,
      maxMs: profile.maxMinutes * 60_000,
      onClip: (blob, index) => {
        writes.add(blob, index);
      },
      onTick: (total, clip, isPaused) => {
        setElapsed(total);
        setClipIndex(clip);
        setPaused(isPaused);
        if (isPaused !== lastPausedRef.current) {
          lastPausedRef.current = isPaused;
          publishState(isPaused ? 'paused' : 'recording', total);
        }
      },
      onLimit: () => {
        setLimitHit(true);
        void finishRecording();
      },
    });
    recorderRef.current = recorder;
    recorder.start();
    lastPausedRef.current = false;
    publishState('recording', 0);
    startBadgeClock();
    enterPhase('recording');
  }

  /** The shared screen ended during the countdown: drop everything and return to setup. */
  async function abortCountdown() {
    clearRecordingState();
    releaseBurnedCamera();
    streamsRef.current.audioStop?.();
    streamsRef.current.compositorStop?.();
    void chrome.runtime.sendMessage({ type: 'recording:setOverlays', enabled: false }).catch(() => {});
    await sendToBackground({ type: 'recording:end' }).catch(() => {});
    streamsRef.current.display?.getTracks().forEach((tr) => tr.stop());
    streamsRef.current = {};
    updateTabAudio('off');
    enterPhase('setup');
    void focusSelf();
  }

  async function stopRecording() {
    if (!recorderRef.current || phaseRef.current !== 'recording') return;
    await recorderRef.current.stop();
    await finishRecording();
  }

  async function finishRecording() {
    if (phaseRef.current !== 'recording') return;
    enterPhase('saving');
    clearRecordingState();
    void sendToBackground({ type: 'recording:end' }).catch(() => {});
    void focusSelf();
    cleanupStreams();
    await collectClips();
  }

  async function collectClips(retry = false) {
    if (retry && phaseRef.current !== 'failed') return;
    enterPhase('saving');
    const { files, failed } = await writesRef.current!.collect(retry);
    setSavedFiles(files);
    setFailedClips(failed);
    enterPhase(failed.length || !files.length ? 'failed' : 'done');
  }

  async function buildMetadata(files: string[]): Promise<ReportMetadata> {
    return {
      kind: 'screencast',
      moments: moments.length ? moments : undefined,
      fields: reportAnswers(profile?.reportFields, answers),
      reporter: reporterFor(settings?.reporter, profile!),
      description: withAnswers(exportDescription(description, profile?.descriptionTemplate), profile?.id, profile?.questions, responses),
      capturedAt: startedAtRef.current,
      pageUrl: '',
      pageTitle: '',
      environment: await collectEnvironment(),
      consoleErrors: [],
      clickPath: [],
      notes: [],
      files,
      extensionVersion: extensionVersion(),
    };
  }

  const [preview, setPreview] = useState<ReportMetadata>();
  const revision = () => JSON.stringify([description, !!omit.reporter, moments, reportAnswers(profile?.reportFields, answers), responses]);
  const guard = useReportGuard((baseline) => !!profile && phase === 'done' &&
    revision() !== (baseline ?? JSON.stringify([profile.descriptionTemplate || '', !!profile.privacy?.includes('reporter'), [], null, []])));
  const metadata = preview && { ...preview, description: withAnswers(exportDescription(description, profile?.descriptionTemplate), profile?.id, profile?.questions, responses), fields: reportAnswers(profile?.reportFields, answers), moments: moments.length ? moments : undefined };

  const savingRef = useRef(false);
  const [savingReport, setSavingReport] = useState(false);
  const lastReport = useRef<{ key: string; id: string; file: SavedFile; meta: ReportMetadata } | null>(null);

  async function saveReport(handoff: 'none' | 'email' | 'clipboard') {
    if (!profile || phaseRef.current !== 'done' || !savedFiles.length || savingRef.current) return;
    savingRef.current = true;
    setSavingReport(true);
    setErrorKey(null);
    setCopied(false);
    setCopyFallback(null);
    const savedRevision = revision();
    const filePaths = savedFiles.map((f) => f.path);
    let stage = 'export.json';
    try {
      let report = lastReport.current;
      if (!report || report.key !== savedRevision || !await available(report.file)) {
        const meta = reviewed(metadata ?? await buildMetadata(filePaths), omit);
        checkedJSON(meta);
        const file = await saveJson(meta, profile.subfolder, companionFilename(baseNameRef.current));
        report = lastReport.current = { key: savedRevision, id: newId(), file, meta };
      }
      const { file: json, meta } = report;
      stage = 'export.history';
      setSavedJson(json);
      const allFiles = [...savedFiles, json];
      await addHistoryEntry({
        recipientFingerprint: await recipientFingerprint(profile),
        profileId: profile.id,
        id: report.id,
        kind: 'screencast',
        createdAt: new Date().toISOString(),
        files: allFiles.map((f) => f.path),
        downloadIds: allFiles.map((f) => f.downloadId),
        description: meta.description,
        build: meta.fields?.build,
        pageUrl: '',
        pageTitle: '',
      });
      guard.saved.current = savedRevision;
      await forgetRecording(recoveryId.current).catch(console.warn);
      stage = 'export.share';
      const reported = { ...meta, files: allFiles.map((f) => f.path) };
      if (handoff !== 'none' && !await confirmAttachments(profile, allFiles)) return;
      if (handoff === 'email') {
        const recipient = await checkedRecipient(profile, reported.files);
        if (!recipient) return;
        const message = {
          to: recipient.emailTo,
          cc: recipient.emailCc,
          subject: `${recipient.subjectPrefix} ${t('mailto.subject.screencast')}`.trim(),
          body: buildReportBody(reported, t),
          ...mailSummary(reported, t),
        };
        const url = buildMailtoUrl(message);
        if (!url) return manualMail(message);
        window.open(url, '_self');
      } else if (handoff === 'clipboard') {
        const markdown = buildMarkdownReport(reported, t);
        // The clips are already on disk, so a refused clipboard costs the paste,
        // not the recording — hand the text over to be copied by hand instead.
        if (await copyText(markdown)) setCopied(true);
        else setCopyFallback(markdown);
      }
    } catch (err) {
      console.error(err);
      if (err instanceof ReportLimit) {
        setErrorKey(err.message);
        await explainLimit(err, profile.subfolder, baseNameRef.current).catch(() => setErrorKey(stage));
      } else setErrorKey(stage);
    } finally {
      savingRef.current = false;
      setSavingReport(false);
    }
  }

  const audioPanel = (
    <div style="margin-bottom: 12px;">
      <div role="status" style={tabAudio === 'ended' || tabAudio === 'muted' || mic === 'lost' ? 'color: var(--danger);' : ''}>
        {t(audioLabel(mic, phase === 'setup' && shareAudio ? 'live' : tabAudio, muted))}
      </div>
      {mic === 'ready' && audioCtxRef.current && (
        <div role="meter" aria-label={t('recorder.mic.label')} aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={micLevel} style="background: var(--panel-2); border-radius: 6px; height: 12px; overflow: hidden; margin-top: 6px;">
          <div style={`height: 100%; width: ${micLevel}%; background: var(--ok); transition: width 0.1s;`} />
        </div>
      )}
      {phase === 'setup' && (
        <div class="hint" style="margin-top: 6px;">{t(shareAudio ? 'recorder.tab.scope' : 'recorder.mic.scope')}</div>
      )}
      {mic === 'pending' && <button style="margin-top: 6px;" onClick={() => updateMic('skipped')}>
        {t('recorder.mic.skip')}
      </button>}
    </div>
  );

  return (
    <div style="max-width: 560px; margin: 0 auto; padding: 32px 16px;">
      <h1>
        {t('recorder.title')}
        <AppVersion />
      </h1>

      {phase === 'setup' && (
        <div class="card">
          <label class="toggle">
            <input type="checkbox" checked={shareAudio} onChange={e => setShareAudio(e.currentTarget.checked)} />
            {t('recorder.tab.label')}
          </label>
          {mic !== 'pending' && (
            <label class="toggle">
              <input type="checkbox" checked={mic === 'ready' || mic === 'muted'} onChange={e => {
                if (e.currentTarget.checked) {
                  updateMic('pending');
                  void initMicrophone();
                } else {
                  releaseMicrophone();
                  updateMic('skipped');
                }
              }} />
              {t('recorder.tab.narration')}
            </label>
          )}
          {audioPanel}
          <label class="toggle" style="margin-top: 14px;">
            <input type="checkbox" checked={cameraOn} onChange={(e) => setCameraOn(e.currentTarget.checked)} />
            {t('recorder.camera.label')}
          </label>
          {cameraOn && cameraDenied && <div class="hint">{t('recorder.camera.denied')}</div>}

          {profile && (
            <div class="hint" style="margin-top: 8px;">
              {t('options.record.clipMinutes')}: {profile.clipMinutes} · {t('options.record.maxMinutes')}: {profile.maxMinutes}
            </div>
          )}

          <button class="primary" style="margin-top: 16px; width: 100%;" disabled={!profile || mic === 'pending'} onClick={() => void begin()}>
            🎥 {t('recorder.start')}
          </button>
          <div class="hint" style="margin-top: 6px;">{t('recorder.chooseSource')}</div>
        </div>
      )}

      {phase === 'countdown' && (
        <div class="card" style="text-align: center; font-size: 64px; padding: 48px;">
          {countdown > 0 ? countdown : ''}
          <div style="font-size: 14px; color: var(--muted);">{countdown > 0 ? t('recorder.countdown', { n: countdown }) : ''}</div>
        </div>
      )}

      {phase === 'recording' && (
        <div class="card">
          <div style="display: flex; align-items: center; gap: 10px; font-size: 22px;">
            <span style={`width: 12px; height: 12px; border-radius: 50%; background: ${paused ? 'var(--faint)' : 'var(--danger)'}; display: inline-block;`} />
            {formatElapsed(elapsed)}
            <span class="hint">{t('recorder.clip', { n: clipIndex })}</span>
          </div>
          {cameraBurned && <div class="hint camera-burned">{t('recorder.camera.burned')}</div>}
          {audioPanel}
          <div class="row">
            {!paused && <button onClick={mark}>{t('mark.now')} ({moments.length})</button>}
            {mic === 'ready' && <button onClick={() => setMicMuted(!muted)}>
              {t(muted ? 'mic.unmute' : 'mic.mute')}
            </button>}
            {!paused ? (
              <button onClick={() => { recorderRef.current?.pause(); }}>⏸ {t('recorder.pause')}</button>
            ) : (
              <button onClick={() => { recorderRef.current?.resume(); }}>▶ {t('recorder.resume')}</button>
            )}
            <button class="primary" onClick={() => void stopRecording()}>
              ⏹ {t('recorder.stop')}
            </button>
          </div>
        </div>
      )}

      {(phase === 'saving' || phase === 'failed' || phase === 'done') && (
        <div class="card">
          {limitHit && <div style="color: var(--danger); margin-bottom: 8px;">{t('recorder.limitReached')}</div>}
          {phase === 'saving' && <div role="status">{t('recorder.saving')}</div>}
          {phase === 'failed' && (
            <div role="alert">
              {failedClips.length ? (
                <>
                  <p>{t('recorder.failedClips', { clips: failedClips.join(', ') })}</p>
                  <button onClick={() => void collectClips(true)}>{t('editor.retry')}</button>
                </>
              ) : t('recorder.noClips')}
            </div>
          )}
          {phase === 'done' && (
            <div>{t('recorder.saved', { n: savedFiles.length, path: profile?.subfolder ?? 'UsrHelper' })}</div>
          )}
          <Attachments files={savedJson ? [...savedFiles, savedJson] : savedFiles} />

          {moments.length > 0 && <fieldset disabled={savingReport}>
            <legend>{t('mark.list')}</legend>
            {moments.map((m, i) => <div key={i} style="overflow-wrap:anywhere">
              {formatElapsed(m.elapsedMs)} · #{m.clip} +{formatElapsed(m.offsetMs)} · {' '}
              {failedClips.includes(m.clip) ? t('mark.missing') :
                phase === 'done' ? savedFiles[m.clip - 1]?.path ?? t('mark.missing') : ''}
              <input aria-label={t('mark.label')} maxLength={120} value={m.label} onInput={event => {
                const label = event.currentTarget.value;
                setMoments(items => items.map((item, j) => i === j ? { ...item, label } : item));
              }} />
              <button onClick={() => setMoments(items => items.filter((_, j) => i !== j))}>{t('mark.remove')}</button>
            </div>)}
          </fieldset>}
          <div inert={savingReport} aria-busy={savingReport}>
          {phase === 'done' && (metadata ? <>
            <Review meta={metadata} omit={omit} change={setOmit} />
            <pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto">
              {JSON.stringify(reviewed(metadata, omit), null, 2)}
            </pre>
          </> : <button onClick={async () => setPreview(await buildMetadata(savedFiles.map(f => f.path)))}>
            {t('editor.preview')}
          </button>)}
          {omit.reporter && <div class="hint">{t('review.exclude')} · {t('review.reporter')}</div>}
          <ProjectQuestions profile={profile} answers={responses} change={setResponses} />
          <ReportFields fields={profile?.reportFields} answers={answers} change={setAnswers} />
          <ReportDescription value={description} template={profile?.descriptionTemplate}
            onChange={setDescription} />
          <div class="row" style="margin-top: 10px;">
            <button class="primary" disabled={phase !== 'done' || savingReport} onClick={() => void saveReport('none')}>
              💾 {t('common.save')}
            </button>
            <button class="primary" disabled={phase !== 'done' || savingReport} onClick={() => void saveReport('email')}>
              ✉ {t('recorder.saveEmail')}
            </button>
            <button class="primary" disabled={phase !== 'done' || savingReport} onClick={() => void saveReport('clipboard')}>
              📋 {t('recorder.saveCopy')}
            </button>
          </div>
          </div>
          {phase === 'done' && (
            <div class="hint" style="margin-top: 8px;">
              {t('mailto.attachReminder', { files: (savedJson ? [...savedFiles, savedJson] : savedFiles).map((f) => f.path).join(', ') })}
            </div>
          )}
          {copied && (
            <div class="card" style="border-color: var(--ok); margin-top: 10px;">{t('clipboard.copied')}</div>
          )}
          {copyFallback && (
            <div class="card" style="border-color: var(--danger); margin-top: 10px;">
              <div>{t('clipboard.error')}</div>
              <textarea
                readOnly
                class="clipboard-fallback"
                ref={selectAll}
                style="width: 100%; min-height: 120px; margin-top: 6px;"
                value={copyFallback}
              />
            </div>
          )}
        </div>
      )}

      {phase === 'error' && errorKey && (
        <div class="card" style="border-color: var(--danger);">
          <div>{t(errorKey)}</div>
          <button style="margin-top: 10px;" onClick={() => { setErrorKey(null); enterPhase('setup'); }}>
            {t('editor.retry')}
          </button>
        </div>
      )}
      {phase !== 'error' && errorKey && (
        <div class="card" style="border-color: var(--danger); margin-top: 10px;">{t(errorKey)}</div>
      )}
    </div>
  );
}
