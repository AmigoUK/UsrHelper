import { useEffect, useRef, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { available, forgetRecording, unfinishedRecordings } from '@/lib/clipRecovery';
import { checkedJSON, ReportLimit } from '@/lib/exportCheck';
import { buildBaseName } from '@/lib/filenames';
import { recipientFingerprint } from '@/lib/profiles';
import { recoveredMetadata, recoveryParts } from '@/lib/recovered';
import { useReportGuard } from '@/lib/reportGuard';
import { saveJson, type SavedFile } from '@/lib/save';
import { addHistoryEntry, loadHistory, loadSettings } from '@/lib/storage';
import type { ProjectProfile } from '@/lib/types';
import { Attachments } from '@/components/Attachments';

async function inspect(id: string) {
  const session = (await unfinishedRecordings()).find(s => s.id === id);
  if (!session) throw Error('No longer available');
  const ids = await Promise.all(session.clips.map(async c => await available(c.downloadId) ? c.downloadId : -1));
  return { session, parts: recoveryParts(session, new Set(ids)) };
}

export function Recover({ id }: { id: string }) {
  const { t } = useT();
  const [data, setData] = useState<Awaited<ReturnType<typeof inspect>>>();
  const [profiles, setProfiles] = useState<ProjectProfile[]>([]);
  const [project, setProject] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedFile[]>();
  const pending = useRef<{ key: string; file: SavedFile }>();
  const profile = profiles.find(p => p.id === project);
  useReportGuard(() => busy || (!saved && !!description));
  useEffect(() => {
    void Promise.all([inspect(id), loadSettings()]).then(([current, settings]) => {
      setData(current);
      setProfiles(settings.profiles);
    }).catch(() => setError(t('recover.unavailable')));
  }, [id]);

  async function save() {
    if (busy || saved || !data || !profile) return;
    setBusy(true);
    setError('');
    try {
      await navigator.locks.request('recover-report:' + id, async () => {
        const historyId = 'recovered-' + id;
        const previous = (await loadHistory()).find(h => h.id === historyId);
        if (previous) {
          await forgetRecording(id);
          setSaved(previous.files.map((path, i) => ({ path, downloadId: previous.downloadIds[i] })));
          return;
        }
        const current = await inspect(id);
        if (JSON.stringify(current) !== JSON.stringify(data)) {
          setData(current);
          setError(t('recover.changed'));
          return;
        }
        const { session, parts } = current;
        if (!parts.present.length) throw Error('No files');
        if (parts.partial && !confirm(t('recover.partial') + '\n' + parts.mapping)) return;
        const settings = await loadSettings();
        if (JSON.stringify(settings.profiles.find(p => p.id === project)) !== JSON.stringify(profile)) {
          setProfiles(settings.profiles);
          setProject('');
          setError(t('recover.changed'));
          return;
        }
        const meta = recoveredMetadata(session, parts, description, chrome.runtime.getManifest().version);
        const key = JSON.stringify([project, profile.subfolder, checkedJSON(meta)]);
        if (pending.current?.key !== key || !await available(pending.current.file.downloadId)) {
          const file = await saveJson(meta, profile.subfolder, buildBaseName(new Date()) + '_recovered.json');
          pending.current = { key, file };
        }
        const files = [...parts.present.map(c => ({ path: c.name, downloadId: c.downloadId })), pending.current.file];
        await addHistoryEntry({
          id: historyId, kind: 'screencast', createdAt: new Date().toISOString(), profileId: project,
          recipientFingerprint: await recipientFingerprint(profile),
          description: meta.description, pageTitle: '', pageUrl: '',
          files: files.map(f => f.path), downloadIds: files.map(f => f.downloadId),
        });
        await forgetRecording(id);
        setSaved(files);
      });
    } catch (e) {
      setError(e instanceof ReportLimit ? e.message : t('recover.failed'));
    } finally { setBusy(false); }
  }
  return <section class="card">
    <h1>{t('recover.create')}</h1>
    {error && <p role="alert">{error}</p>}
    {saved ? <>
      <p role="status">{t('recover.saved')}</p>
      <Attachments files={saved} />
    </> : data && <fieldset disabled={busy}>
      <legend>{new Date(data.session.startedAt).toLocaleString()}</legend>
      <p>{t('recover.hint')}</p>
      {data.parts.partial && <p role="alert">{t('recover.gaps')}</p>}
      <ul>{data.session.clips.map(c => <li key={c.index} style="overflow-wrap:anywhere">
        #{c.index} · {c.name} {!data.parts.present.includes(c) && t('popup.recovery.missing')}
      </li>)}</ul>
      <label>{t('recover.project')}
        <select value={project} onChange={e => setProject(e.currentTarget.value)}>
          <option value="">—</option>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {profile && <p style="overflow-wrap:anywhere">{t('popup.history.to')} {profile.emailTo.join(', ') || '—'}
        <br />CC {profile.emailCc.join(', ') || '—'}</p>}
      <label>{t('editor.description.label')}
        <textarea rows={6} value={description} onInput={e => setDescription(e.currentTarget.value)} />
      </label>
      <button class="primary" disabled={!profile || !data.parts.present.length} onClick={save}>{t('recover.save')}</button>
    </fieldset>}
    <p><a href="reports.html">{t('recover.back')}</a></p>
  </section>;
}
