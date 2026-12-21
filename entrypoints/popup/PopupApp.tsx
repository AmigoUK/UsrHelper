import { useEffect, useState } from 'preact/hooks';
import { AppVersion } from '@/components/AppVersion';
import { useT } from '@/lib/i18n';
import type { CaptureMode } from '@/lib/messages';
import { isRestrictedUrl, sendToBackground } from '@/lib/messages';
import { audioLabel } from '@/lib/tabAudio';
import type { RecordingState } from '@/lib/recordingState';
import { RECORDING_STATE_KEY, elapsedAt, formatElapsed } from '@/lib/recordingState';
import { profileForUrl } from '@/lib/profiles';
import { loadSettings } from '@/lib/storage';
import type { Settings } from '@/lib/types';
import { RecoveryList } from './RecoveryList';
import { Drafts } from './Drafts';
import { HistoryList } from './HistoryList';

export function PopupApp() {
  const { t } = useT();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [profileId, setProfileId] = useState('');
  const [delay, setDelay] = useState(0);
  const [until, setUntil] = useState(0);
  useEffect(() => {
    void chrome.storage.session.get('captureUntil').then(r => setUntil(Number(r.captureUntil) || 0));
  }, []);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void chrome.storage.session.get('captureFailed').then(({ captureFailed }) => setFailed(!!captureFailed));
  }, []);
  const [restricted, setRestricted] = useState(false);
  const [rec, setRec] = useState<RecordingState | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    void chrome.storage.session
      .get(RECORDING_STATE_KEY)
      .then((r) => setRec((r[RECORDING_STATE_KEY] as RecordingState | undefined) ?? null));
    const onChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area !== 'session' || !(RECORDING_STATE_KEY in changes)) return;
      setRec((changes[RECORDING_STATE_KEY].newValue as RecordingState | undefined) ?? null);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const hasRec = rec !== null;
  useEffect(() => {
    if (!hasRec && !until) return;
    const id = setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [hasRec, until]);

  const command = async (c: 'pause' | 'resume' | 'stop' | 'mute' | 'unmute' | 'mark') => {
    try {
      await sendToBackground({ type: 'recording:command', command: c });
    } finally {
      if (c === 'stop') window.close();
    }
  };

  useEffect(() => {
    void Promise.all([loadSettings(), chrome.tabs.query({ active: true, currentWindow: true })])
      .then(([prefs, [tab]]) => {
        setProfileId(profileForUrl(prefs, tab?.url));
        setRestricted(isRestrictedUrl(tab?.url));
        setSettings(prefs);
        if (prefs.captureRetentionDays) {
          void sendToBackground({ type: 'captures:cleanup' }).catch(console.error);
        }
      });
  }, []);

  const capture = async (mode: CaptureMode) => {
    await chrome.storage.session.remove('captureFailed');
    if (mode === 'visible' && delay) {
      void sendToBackground({ type: 'capture', mode, profileId, delay });
      window.close();
      return;
    }
    const result = await sendToBackground<{ error?: string }>({ type: 'capture', mode, profileId });
    if (result?.error) { setFailed(true); return; }
    window.close();
  };

  const startRecording = async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL(`/recorder.html?profile=${encodeURIComponent(profileId)}`) });
    window.close();
  };

  return (
    <div style="width: 320px; padding: 12px;">
      <div class="row" style="margin-bottom: 10px;">
        <strong style="font-size: 15px;">
          {t('app.name')}
          <AppVersion />
        </strong>
        <button
          style="flex: 0 0 auto;"
          onClick={() => chrome.runtime.openOptionsPage()}
          title={t('popup.settings')}
        >
          ⚙ {t('popup.settings')}
        </button>
      </div>

      {settings && settings.profiles.length > 1 && (
        <div style="margin-bottom: 10px;">
          <label>{t('popup.profile.label')}</label>
          <select
            value={profileId}
            onChange={(e) => setProfileId(e.currentTarget.value)}
          >
            {settings.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {failed && <p role="alert">{t('popup.captureFailed')}</p>}
      {restricted && <div class="hint" style="margin-bottom: 8px;">{t('popup.pageNotSupported')}</div>}

      {until > Date.now() ? <button class="danger" onClick={async () => {
        await sendToBackground({ type: 'capture:cancel' });
        setUntil(0);
      }}>{t('delay.cancel')} ({Math.ceil((until - Date.now()) / 1000)} s)</button> :
        <div class="row" role="group" aria-label={t('delay.title')} style="margin-bottom:6px">
          {t('delay.title')}
          {[0, 3, 5].map(n => <label key={n}><input type="radio" name="delay" checked={delay === n}
            onChange={() => setDelay(n)} />{n ? n + ' s' : t('delay.now')}</label>)}
        </div>}
      <div style="display: grid; gap: 6px;">
        <button class="primary" disabled={!settings || restricted || until > Date.now()} onClick={() => capture('visible')}>
          📷 {t('popup.screenshot.visible')}
        </button>
        <button disabled={!settings || restricted || until > Date.now()} onClick={() => capture('fullpage')}>
          📜 {t('popup.screenshot.fullpage')}
        </button>
        <button disabled={!settings || restricted || until > Date.now()} onClick={() => capture('region')}>
          ✂ {t('popup.screenshot.region')}
        </button>
        {rec === null ? (
          <button disabled={!settings} onClick={startRecording}>🎥 {t('popup.record.start')}</button>
        ) : rec.phase === 'countdown' ? (
          <div class="rec-panel">
            <span class="rec-dot" />
            <span>{t('popup.record.starting')}</span>
          </div>
        ) : (
          <div class="rec-panel">
            <div class="row">
              <span class={`rec-dot${rec.phase === 'paused' ? ' paused' : ''}`} />
              <span style="flex: 1;">
                {rec.phase === 'paused' ? t('popup.record.paused') : t('popup.record.inProgress')}
              </span>
              <strong>{formatElapsed(elapsedAt(rec, Date.now()))}</strong>
            </div>
            {rec.mic && <div class="hint" role="status">{t(audioLabel(rec.mic, rec.tabAudio ?? 'off', rec.micMuted))}</div>}
            <div class="row" style="margin-top: 6px;">
              {rec.phase === 'recording' && <button onClick={() => command('mark')}>{t('mark.now')}</button>}
              {rec.mic === 'ready' && <button onClick={() => command(rec.micMuted ? 'unmute' : 'mute')}>
                {t(rec.micMuted ? 'mic.unmute' : 'mic.mute')}
              </button>}
              <button onClick={() => command(rec.phase === 'paused' ? 'resume' : 'pause')}>
                {rec.phase === 'paused' ? t('popup.record.resume') : t('popup.record.pause')}
              </button>
              <button class="primary" onClick={() => command('stop')}>
                {t('popup.record.stop')}
              </button>
            </div>
          </div>
        )}
      </div>

      <button style="width:100%;margin-top:6px" onClick={() =>
        chrome.tabs.create({ url: chrome.runtime.getURL('/editor.html?import=1') })}>{t('image.open')}</button>
      <Drafts />
      <RecoveryList />
      <HistoryList />
    </div>
  );
}
