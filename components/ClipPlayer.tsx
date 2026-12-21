import { editFrame, frameTime } from '@/lib/videoFrame';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { formatElapsed } from '@/lib/recordingState';
import type { ReportMetadata } from '@/lib/types';

export function ClipPlayer({ report }: { report: ReportMetadata }) {
  const { t } = useT();
  const [selected, setSelected] = useState(0);
  const markers = report.moments ?? [];
  const [clip, setClip] = useState(markers[0]?.clip ?? 1);
  const marker = markers[selected];
  const expected = report.files[clip - 1];
  const [source, setSource] = useState('');
  const [filename, setFilename] = useState('');
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const [includeTime, setIncludeTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(true);
  const [time, setTime] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const timer = useRef<number>();
  const target = useRef<number>();
  const stopSeeking = () => {
    window.clearTimeout(timer.current);
    target.current = undefined;
  };
  useEffect(() => () => {
    stopSeeking();
    if (source) URL.revokeObjectURL(source);
  }, [source]);

  function clear() {
    video.current?.pause();
    stopSeeking();
    setSource('');
    setPaused(true);
    setTime(0);
    setIncludeTime(false);
    setFilename('');
    setReady(false);
    setStatus('');
  }
  function choose(file?: File) {
    if (!file) return;
    clear();
    const basename = (s: string) => s.split('/').pop();
    if (!file.size || !/\.webm$/i.test(file.name)) return setStatus('clip.invalid');
    if (file.name !== basename(expected)) {
      if (report.files.some(path => basename(path) === file.name)) return setStatus('clip.wrong');
      if (!window.confirm([t('clip.renamed'), expected, file.name].join('\n'))) return;
    }
    setFilename(file.name);
    setSource(URL.createObjectURL(file));
  }
  function seek() {
    const player = video.current;
    if (!player || !marker) return;
    player.pause();
    stopSeeking();
    const seconds = marker.offsetMs / 1000;
    const ranges = player.seekable;
    let found = false;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= seconds && seconds < ranges.end(i)) found = true;
    }
    if (!found) return setStatus('clip.manual');
    setStatus('');
    target.current = seconds;
    timer.current = window.setTimeout(() => {
      stopSeeking();
      setStatus('clip.manual');
    }, 6000);
    try { player.currentTime = seconds; }
    catch { stopSeeking(); setStatus('clip.manual'); }
  }
  return <section style="overflow-wrap:anywhere">
    <label>{t('clip.list')}
      <select style="max-width:100%" value={clip} onChange={e => {
        const next = Number(e.currentTarget.value);
        clear();
        setClip(next);
        setSelected(markers.findIndex(m => m.clip === next));
      }}>
        {report.files.map((file, i) => <option key={i} value={i + 1}>#{i + 1} · {file}</option>)}
      </select>
    </label>
    {markers.length > 0 && <h3>{t('mark.list')}</h3>}
    <div class="row" style="flex-wrap:wrap">
      {markers.map((m, i) => <button key={i} aria-pressed={selected === i}
        class={selected === i ? 'primary' : ''} onClick={() => {
          if (clip !== m.clip) { clear(); setClip(m.clip); }
          else { video.current?.pause(); stopSeeking(); setStatus(''); }
          setSelected(i);
        }}>#{m.clip} · {formatElapsed(m.offsetMs)} {m.label}</button>)}
    </div>
    <p>{t('clip.expected')} <strong>{expected}</strong>{marker && <> · <code>{formatElapsed(marker.offsetMs)}.{String(marker.offsetMs % 1000).padStart(3, '0')}</code></>}</p>
    <label>{t('clip.pick')} <input type="file" accept=".webm,video/webm"
      onChange={e => { choose(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label>
    {source && <>
      <p>{filename}</p>
      <video key={source} ref={video} src={source} controls preload="auto" style="width:100%;max-height:52vh"
        onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onSeeking={() => setReady(false)}
        onCanPlay={() => setReady(true)}
        onError={() => { stopSeeking(); setReady(false); setStatus('clip.invalid'); }}
        onSeeked={e => {
          setReady(e.currentTarget.readyState >= 2);
          setTime(e.currentTarget.currentTime);
          if (target.current === undefined) return;
          const ok = Math.abs(e.currentTarget.currentTime - target.current) < 1;
          stopSeeking();
          setStatus(ok ? 'clip.found' : 'clip.manual');
        }} />
      <div class="row">
        {marker && <button class="primary" disabled={!ready} onClick={seek}>{t('clip.jump')}</button>}
        <button onClick={clear}>{t('clip.release')}</button>
      </div>
      <p class="hint">{t('frame.hint')}</p>
      <label><input type="checkbox" checked={includeTime} onChange={e => setIncludeTime(e.currentTarget.checked)} />
        {t('frame.add')} · {frameTime(time)}</label>
      <button disabled={busy || !ready || !paused} onClick={async () => {
        const player = video.current;
        if (!player || busy) return;
        setBusy(true);
        setStatus('');
        try { await editFrame(player, includeTime); }
        catch { if (video.current === player) setStatus('frame.failed'); }
        finally { setBusy(false); }
      }}>{t('frame.edit')}</button>
    </>}
    {status && <p role="status">{t(status)}</p>}
  </section>;
}
