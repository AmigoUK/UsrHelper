import { useEffect, useRef, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { formatElapsed } from '@/lib/recordingState';
import type { ReportMetadata } from '@/lib/types';

export function ClipPlayer({ report }: { report: ReportMetadata }) {
  const { t } = useT();
  const [selected, setSelected] = useState(0);
  const marker = report.moments![selected];
  const expected = report.files[marker.clip - 1];
  const [source, setSource] = useState('');
  const [filename, setFilename] = useState('');
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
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
    if (!player) return;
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
    <h3>{t('mark.list')}</h3>
    <div class="row" style="flex-wrap:wrap">
      {report.moments!.map((m, i) => <button key={i} aria-pressed={selected === i}
        class={selected === i ? 'primary' : ''} onClick={() => {
          if (marker.clip !== m.clip) clear();
          else { video.current?.pause(); stopSeeking(); setStatus(''); }
          setSelected(i);
        }}>#{m.clip} · {formatElapsed(m.offsetMs)} {m.label}</button>)}
    </div>
    <p>{t('clip.expected')} <strong>{expected}</strong> · <code>{formatElapsed(marker.offsetMs)}.{String(marker.offsetMs % 1000).padStart(3, '0')}</code></p>
    <label>{t('clip.pick')} <input type="file" accept=".webm,video/webm"
      onChange={e => { choose(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label>
    {source && <>
      <p>{filename}</p>
      <video key={source} ref={video} src={source} controls preload="auto" style="width:100%;max-height:52vh"
        onCanPlay={() => setReady(true)}
        onError={() => { stopSeeking(); setReady(false); setStatus('clip.invalid'); }}
        onSeeked={e => {
          if (target.current === undefined) return;
          const ok = Math.abs(e.currentTarget.currentTime - target.current) < 1;
          stopSeeking();
          setStatus(ok ? 'clip.found' : 'clip.manual');
        }} />
      <div class="row">
        <button class="primary" disabled={!ready} onClick={seek}>{t('clip.jump')}</button>
        <button onClick={clear}>{t('clip.release')}</button>
      </div>
    </>}
    {status && <p role="status">{t(status)}</p>}
  </section>;
}
