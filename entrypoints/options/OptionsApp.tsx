import { DeskSettings } from '@/components/Desk';
import { mailbox, portal, storeDesks, loadDesks } from '@/lib/desk';
import { privacyKeys } from '@/lib/reportContext';
import { fieldKeys } from '@/lib/reportFields';
import { retentionDays } from '@/lib/captureRetention';
import { sendToBackground } from '@/lib/messages';
import { templateAction } from '@/lib/reportTemplate';
import { AnnotationControls } from '@/components/AnnotationControls';
import { DEFAULT_STYLE, readStyle } from '@/lib/annotations/style';
import { ListField } from '@/components/ListField';
import { isDirty, type OptionsState } from '@/lib/settingsDraft';
import { resolveProfile } from '@/lib/profiles';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AppFooter } from '@/components/AppFooter';
import { AppVersion } from '@/components/AppVersion';
import { useT, type Language } from '@/lib/i18n';
import { parseDomainList } from '@/lib/domainScope';
import { profileFilename } from '@/lib/filenames';
import { buildProfileFile, parseProfileFile, type SharedProfile } from '@/lib/profileFile';
import { saveJson } from '@/lib/save';
import { defaultProfile, loadSettings, newId, saveSettings } from '@/lib/storage';
import {
  BUBBLE_POSITION_KEY,
  CORNER_POSITIONS,
  cornerOf,
  parsePosition,
  type BubbleCorner,
} from '@/lib/bubblePosition';
import type { ProjectProfile, Settings } from '@/lib/types';

const emailList = (value: string): string[] =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function positionChanged(saved: OptionsState, draft: OptionsState) {
  return saved.bubblePosition.fx !== draft.bubblePosition.fx || saved.bubblePosition.fy !== draft.bubblePosition.fy;
}

export function OptionsApp() {
  const { t, lang, setLang } = useT();
  const [state, setState] = useState<{ saved: OptionsState; draft: OptionsState } | null>(null);
  const [tabId, setTabId] = useState('');
  const [saving, setSaving] = useState(false);
  const [incoming, setIncoming] = useState<Settings | null>(null);
  const [revision, setRevision] = useState(0);
  const [oversized, setOversized] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const [savedToast, setSavedToast] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [pending, setPending] = useState<SharedProfile | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [bindings, setBindings] = useState<chrome.commands.Command[]>([]);
  useEffect(() => {
    const refresh = () => { void chrome.commands.getAll().then(setBindings); };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  useEffect(() => {
    void Promise.all([loadSettings(), chrome.storage.local.get(BUBBLE_POSITION_KEY), loadDesks()]).then(([settings, local, desks]) => {
      const saved = { settings, desks, bubblePosition: parsePosition(local[BUBBLE_POSITION_KEY]) };
      setState({ saved, draft: saved });
      setTabId(settings.activeProfileId);
    });
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'sync' && changes.settings) {
        void loadSettings().then(setIncoming);
        return;
      }
      if (area !== 'local' || !(BUBBLE_POSITION_KEY in changes)) return;
      const bubblePosition = parsePosition(changes[BUBBLE_POSITION_KEY].newValue);
      setState(current => {
        if (!current) return current;
        const { saved, draft } = current;
        const edited = positionChanged(saved, draft);
        return { saved: { ...saved, bubblePosition }, draft: edited ? draft : { ...draft, bubblePosition } };
      });
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const dirty = !!state && isDirty(state.saved, state.draft);
  useLayoutEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const changedSettings = !!state && isDirty(state.saved, { ...state.saved, settings: state.draft.settings });
  const conflict = state && incoming && isDirty(state.saved, { ...state.saved, settings: incoming });
  function review(latest: Settings, keepDraft: boolean) {
    setState(current => current && ({
      saved: { ...current.saved, settings: latest },
      draft: keepDraft ? current.draft : { ...current.draft, settings: latest },
    }));
    if (!keepDraft) {
      setTabId(latest.activeProfileId);
      setRevision(n => n + 1);
    }
    setIncoming(null);
    setSaveFailed(false);
    setSavedToast(false);
  }
  useLayoutEffect(() => {
    if (!state || saving || !incoming) return;
    if (!conflict) setIncoming(null);
    else if (!changedSettings) review(incoming, false);
  }, [incoming, saving, changedSettings, conflict, !!state]);

  if (!state) return null;
  const { draft, saved } = state;
  const { settings, bubblePosition } = draft;
  const cameraCorner = cornerOf(bubblePosition) ?? 'custom';
  const profile = resolveProfile(settings, tabId);
  const template = templateAction(profile.descriptionTemplate ?? '', lang);
  const edit = (patch: Partial<OptionsState>) => {
    setState(current => current && ({ ...current, draft: { ...current.draft, ...patch } }));
    setSavedToast(false);
    setSaveFailed(false);
  };
  const update = (settings: Settings) => edit({ settings });

  const save = async () => {
    const desks = Object.fromEntries(Object.entries(draft.desks ?? {}).filter(([id]) => settings.profiles.some(p => p.id === id)));
    const invalid = Object.keys(desks).find(id => !portal(desks[id].url) ||
      (desks[id].email && !mailbox(desks[id].email!)));
    if (invalid) { setTabId(invalid); return; }
    setOversized(false);
    setSaving(true);
    setSaveFailed(false);
    try {
      if (isDirty(saved, { ...saved, settings })) {
        const written = await navigator.locks.request('usrhelper-settings', async () => {
          const current = await loadSettings();
          if (isDirty(saved, { ...saved, settings: current })) {
            setIncoming(current);
            return false;
          }
          if (new TextEncoder().encode(JSON.stringify(settings)).length + 'settings'.length >
            chrome.storage.sync.QUOTA_BYTES_PER_ITEM) {
            setOversized(true);
            setSaveFailed(true);
            return false;
          }
          await saveSettings(settings);
          return true;
        });
        if (!written) return;
        if (settings.captureRetentionDays && settings.captureRetentionDays !== saved.settings.captureRetentionDays) {
          void sendToBackground({ type: 'captures:cleanup' }).catch(console.error);
        }
        setState(current => current && ({ ...current, saved: { ...current.saved, settings } }));
      }
      if (isDirty(saved, { ...saved, desks })) {
        await storeDesks(saved.desks ?? {}, desks);
        setState(current => current && ({ saved: { ...current.saved, desks }, draft: { ...current.draft, desks } }));
      }
      // An unrelated edit must never move a bubble dragged on another page.
      if (positionChanged(saved, draft)) {
        await chrome.storage.local.set({ [BUBBLE_POSITION_KEY]: bubblePosition });
      }
      setSavedToast(true);
      clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setSavedToast(false), 1500);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const saveButton = () => (
    <div style="margin: 12px 0;">
      <button class="primary" disabled={!dirty || saving || !!conflict} onClick={save}>{t('options.save')}</button>
      {saveFailed && <span role="alert" style="margin-left: 10px;">{t(oversized ? 'options.oversized' : 'options.saveFailed')}</span>}
    </div>
  );

  const updateProfile = (id: string, patch: Partial<ProjectProfile>) => {
    update({
      ...settings,
      profiles: settings.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const addProfile = () => {
    const profile = defaultProfile(newId());
    profile.name = t('options.profiles.newName', { number: settings.profiles.length + 1 });
    update({ ...settings, profiles: [...settings.profiles, profile] });
    setTabId(profile.id);
  };

  const deleteProfile = (id: string) => {
    if (settings.profiles.length <= 1) return;
    const profiles = settings.profiles.filter((p) => p.id !== id);
    setTabId(settings.activeProfileId === id ? profiles[0].id : settings.activeProfileId);
    update({
      ...settings,
      profiles,
      activeProfileId: settings.activeProfileId === id ? profiles[0].id : settings.activeProfileId,
    });
  };

  async function exportProfile(profile: ProjectProfile) {
    setExported(null);
    const saved = await saveJson(buildProfileFile(profile), profile.subfolder, profileFilename(profile.name));
    setExported(saved.path);
  }

  /** Reads the picked file; confirmation only adds it to the draft. */
  async function pickProfileFile(file: File | null) {
    setImportError(null);
    setPending(null);
    if (!file) return;
    const result = parseProfileFile(await file.text());
    if (result.ok) setPending(result.profile);
    else setImportError(result.error);
  }

  function confirmImport() {
    if (!pending) return;
    const profile: ProjectProfile = { id: newId(), ...pending };
    update({ ...settings, profiles: [...settings.profiles, profile] });
    setTabId(profile.id);
    setPending(null);
  }

  const toggle = (key: keyof Settings, label: string) => (
    <label class="toggle">
      <input
        type="checkbox"
        checked={settings[key] as boolean}
        onChange={(e) => update({ ...settings, [key]: e.currentTarget.checked })}
      />
      {t(label)}
    </label>
  );

  return (
    <div style="max-width: 720px; margin: 0 auto; padding: 24px 16px 0;">
      <h1>
        {t('options.title')}
        <AppVersion />
        <a style="margin-left:12px;font-size:14px;" href="/CHANGELOG.txt" target="_blank" rel="noopener">{t('release.changes')}</a>
      </h1>
      {conflict && incoming && !saving && (
        <section role="alert" class="card">
          <strong>{t('options.conflict')}</strong>
          <details>
            <summary>{t('options.compare')}</summary>
            {[incoming, settings].map((data, i) => <div>
              <b>{t(i ? 'options.mine' : 'options.theirs')}</b>
              <pre style="white-space:pre-wrap; overflow-wrap:anywhere">{JSON.stringify(data, null, 2)}</pre>
            </div>)}
          </details>
          <button onClick={() => review(incoming, false)}>{t('options.loadNew')}</button>
          <button onClick={() => review(incoming, true)}>{t('options.keepDraft')}</button>
        </section>
      )}
      {saveButton()}

      <div class="card">
        <label>{t('options.language')}</label>
        <select value={lang} onChange={(e) => setLang(e.currentTarget.value as Language)}>
          <option value="en">{t('options.language.en')}</option>
          <option value="pl">{t('options.language.pl')}</option>
        </select>
      </div>

      <h2>{t('options.reporter.title')}</h2>
      <div class="card">
        <div class="row">
          <div>
            <label>{t('options.reporter.customerNo')}</label>
            <input
              type="text"
              value={settings.reporter.customerNo}
              onInput={(e) =>
                update({ ...settings, reporter: { ...settings.reporter, customerNo: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.company')}</label>
            <input
              type="text"
              value={settings.reporter.company}
              onInput={(e) =>
                update({ ...settings, reporter: { ...settings.reporter, company: e.currentTarget.value } })
              }
            />
          </div>
        </div>
        <div class="row">
          <div>
            <label>{t('options.reporter.firstName')}</label>
            <input
              type="text"
              value={settings.reporter.firstName}
              onInput={(e) =>
                update({ ...settings, reporter: { ...settings.reporter, firstName: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.lastName')}</label>
            <input
              type="text"
              value={settings.reporter.lastName}
              onInput={(e) =>
                update({ ...settings, reporter: { ...settings.reporter, lastName: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.anyDesk')}</label>
            <input
              type="text"
              value={settings.reporter.anyDesk}
              onInput={(e) =>
                update({ ...settings, reporter: { ...settings.reporter, anyDesk: e.currentTarget.value } })
              }
            />
          </div>
        </div>
        <div class="hint">{t('options.reporter.hint')}</div>
      </div>

      <h2>{t('options.profiles.title')}</h2>
      <div class="hint">{t('options.profiles.defaultHint')}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 10px 0;">
        <div role="tablist" aria-label={t('options.profiles.title')} style="display: flex; flex-wrap: wrap; gap: 6px;">
          {settings.profiles.map((item, index) => (
            <button key={item.id} role="tab" id={`tab-${item.id}`} aria-controls="project-panel"
              aria-selected={item.id === profile.id} class={item.id === profile.id ? 'primary' : ''}
              style="overflow-wrap: anywhere;" onClick={() => setTabId(item.id)}
              onKeyDown={event => {
                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                event.preventDefault();
                const count = settings.profiles.length;
                const next = settings.profiles[(index + count + (event.key === 'ArrowRight' ? 1 : -1)) % count];
                setTabId(next.id);
                document.getElementById(`tab-${next.id}`)?.focus();
              }}>
              {item.name || t('options.profiles.name')}
              {item.id === settings.activeProfileId && <span title={t('options.profiles.default')}> ★</span>}
            </button>
          ))}
        </div>
        <button title={t('options.profiles.add')} aria-label={t('options.profiles.add')} onClick={addProfile}>+</button>
        <label class="button-like" style="margin: 0;">
          {t('options.profiles.import')}
          <input
            type="file"
            accept="application/json,.json"
            style="display: none;"
            onChange={(e) => {
              const input = e.currentTarget;
              void pickProfileFile(input.files?.[0] ?? null).finally(() => {
                input.value = '';
              });
            }}
          />
        </label>
      </div>

      {exported && <div class="hint">{t('options.profiles.exported', { path: exported })}</div>}
      {importError && (
        <div class="card" style="border-color: var(--danger);">{t(`options.profiles.error.${importError}`)}</div>
      )}
      {pending && (
        <div class="card" style="border-color: var(--accent);">
          <strong>{t('options.profiles.importPreview')}</strong>
          <div class="hint">{t('options.profiles.importHint')}</div>
          <dl class="import-preview">
            <dt>{t('options.profiles.name')}</dt>
            <dd>{pending.name}</dd>
            <dt>{t('options.profiles.customerNo')}</dt>
            <dd>{pending.customerNo || '—'}</dd>
            <dt>{t('options.email.to')}</dt>
            <dd>{pending.emailTo.join(', ') || '—'}</dd>
            <dt>{t('options.email.cc')}</dt>
            <dd>{pending.emailCc.join(', ') || '—'}</dd>
            <dt>{t('options.folder.label')}</dt>
            <dd>{pending.subfolder}</dd>
            <dt>{t('options.console.domains')}</dt>
            <dd>{pending.domains.join(', ') || '—'}</dd>
          </dl>
          <div class="row" style="gap: 8px;">
            <button class="primary" style="flex: 0 0 auto;" onClick={confirmImport}>
              {t('options.profiles.importConfirm')}
            </button>
            <button style="flex: 0 0 auto;" onClick={() => setPending(null)}>{t('common.cancel')}</button>
          </div>
        </div>
      )}

      <div class="card" key={profile.id + revision} role="tabpanel" id="project-panel" aria-labelledby={`tab-${profile.id}`}>
        <div class="row">
          <div>
            <label>{t('options.profiles.name')}</label>
            <input
              type="text"
              value={profile.name}
              onInput={(e) => updateProfile(profile.id, { name: e.currentTarget.value })}
            />
          </div>
          <div>
            <label>{t('options.profiles.customerNo')}</label>
            <input type="text" maxLength={40} value={profile.customerNo ?? ''}
              onInput={e => updateProfile(profile.id, { customerNo: e.currentTarget.value })} />
          </div>
        </div>
        <div class="hint">{t('options.profiles.customerNoHint')}</div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;">
            <button disabled={profile.id === settings.activeProfileId}
              onClick={() => update({ ...settings, activeProfileId: profile.id })}>
              {t('options.profiles.makeDefault')}
            </button>
            <button onClick={() => void exportProfile(profile)}>{t('options.profiles.export')}</button>
            <button
              class="danger"
              disabled={settings.profiles.length <= 1}
              onClick={() => deleteProfile(profile.id)}
            >
              {t('options.profiles.delete')}
            </button>
        </div>

        <label>{t('options.email.to')}</label>
        <ListField
          placeholder="dev@example.com, qa@example.com"
          value={profile.emailTo ?? []}
          parse={emailList}
          onChange={value => updateProfile(profile.id, { emailTo: value })}
        />

        <label>{t('options.email.cc')}</label>
        <ListField
          placeholder="manager@example.com"
          value={profile.emailCc ?? []}
          parse={emailList}
          onChange={value => updateProfile(profile.id, { emailCc: value })}
        />

        <label>{t('options.console.domains')}</label>
        <ListField
          placeholder="app.example.com, *.staging.example.com, localhost"
          value={profile.domains ?? []}
          parse={parseDomainList}
          onChange={value => updateProfile(profile.id, { domains: value })}
        />
        <div class="hint">{t('options.console.domainsHint')}</div>

        <div class="row">
          <div>
            <label>{t('options.email.subjectPrefix')}</label>
            <input
              type="text"
              value={profile.subjectPrefix}
              onInput={(e) => updateProfile(profile.id, { subjectPrefix: e.currentTarget.value })}
            />
          </div>
          <div>
            <label>{t('options.folder.label')}</label>
            <input
              type="text"
              value={profile.subfolder}
              onInput={(e) => updateProfile(profile.id, { subfolder: e.currentTarget.value })}
            />
          </div>
        </div>
        <div class="hint">{t('options.folder.hint')}</div>

        <fieldset>
          <legend>{t('limit.title')}</legend>
          <div class="row">
            {(['fileMB', 'totalMB'] as const).map(key => <label key={key}>
              {t('limit.' + key)}
              <input type="text" inputMode="numeric" maxLength={6} value={profile.limits?.[key] ?? ''}
                onInput={e => {
                  const input = e.currentTarget;
                  if (input.value && !/^[1-9]\d{0,5}$/.test(input.value)) {
                    input.value = String(profile.limits?.[key] ?? '');
                    return;
                  }
                  const limits = { ...profile.limits, [key]: Number(input.value) || undefined };
                  updateProfile(profile.id, { limits: limits.fileMB || limits.totalMB ? limits : undefined });
                }} />
            </label>)}
          </div>
          <p class="hint">{t('limit.help')}</p>
        </fieldset>
        <fieldset>
          <legend>{t('privacy.defaults')}</legend>
          {privacyKeys.map(key => <label class="toggle" key={key}>
            <input type="checkbox" checked={profile.privacy?.includes(key) ?? false} onChange={e => {
              const keys = privacyKeys.filter(k => k === key ? e.currentTarget.checked : profile.privacy?.includes(k));
              updateProfile(profile.id, { privacy: keys.length ? keys : undefined });
            }} />
            {t(key === 'details' ? 'editor.omitUrl' : 'review.' + key)}
          </label>)}
          <p class="hint">{t('privacy.hint')}</p>
        </fieldset>
        <label for="project-template">{t('options.template.label')}</label>
        <textarea
          id="project-template"
          aria-describedby="template-hint"
          rows={template.remove ? 6 : 3}
          value={profile.descriptionTemplate}
          onInput={(e) =>
            updateProfile(profile.id, { descriptionTemplate: e.currentTarget.value })
          }
        />
        <button type="button" disabled={template.value === null}
          onClick={() => {
            if (template.value !== null) updateProfile(profile.id, { descriptionTemplate: template.value });
          }}>
          {t(template.remove ? 'options.template.remove' : 'options.template.add')}
        </button>
        <div class="hint" id="template-hint">
          {t(template.value === null ? 'options.template.tooLong' : 'options.template.hint')}
        </div>

        <DeskSettings questions={profile.questions} value={draft.desks?.[profile.id]} change={value => {
          const desks = { ...draft.desks };
          if (value) desks[profile.id] = value;
          else delete desks[profile.id];
          edit({ desks });
        }} />
        <fieldset>
          <legend>{t('questions.title')}</legend>
          <p class="hint">{t('questions.hint')}</p>
          {[0,1,2].map(i => <label key={i}>{t('questions.label')} {i+1}
            <input type="text" maxLength={80} value={profile.questions?.[i] ?? ''}
              onInput={event => {
                const questions = Array.from({length:3}, (_, n) => profile.questions?.[n] ?? '');
                questions[i] = event.currentTarget.value;
                updateProfile(profile.id, { questions: questions.some(Boolean) ? questions : undefined });
              }} />
          </label>)}
        </fieldset>
        <fieldset>
          <legend>{t('field.title')}</legend>
          {fieldKeys.map(key => <label key={key}>
            <input type="checkbox" checked={profile.reportFields?.includes(key) ?? false}
              onChange={event => {
                const checked = event.currentTarget.checked;
                const fields = fieldKeys.filter(k => k === key ? checked : profile.reportFields?.includes(k));
                updateProfile(profile.id, { reportFields: fields.length ? fields : undefined });
              }} />{t('field.' + key)}
          </label>)}
        </fieldset>
        <label>
          <input type="checkbox" checked={!!profile.annotationStyle}
            onChange={e => updateProfile(profile.id, { annotationStyle: e.currentTarget.checked ? DEFAULT_STYLE : undefined })} />
          {t('style.project')}
        </label>
        {profile.annotationStyle && (
          <AnnotationControls value={readStyle(profile.annotationStyle) ?? DEFAULT_STYLE}
            onChange={annotationStyle => updateProfile(profile.id, { annotationStyle })} />
        )}
        <div class="hint">{t('style.hint')}</div>

        <div class="row">
          <div>
            <label>{t('options.record.clipMinutes')}</label>
            <input
              type="number"
              min={1}
              max={30}
              defaultValue={profile.clipMinutes}
              onBlur={e => { e.currentTarget.value = String(profile.clipMinutes); }}
              onInput={(e) =>
                updateProfile(profile.id, {
                  clipMinutes: Math.max(1, Number(e.currentTarget.value) || 5),
                })
              }
            />
          </div>
          <div>
            <label>{t('options.record.maxMinutes')}</label>
            <input
              type="number"
              min={1}
              max={180}
              defaultValue={profile.maxMinutes}
              onBlur={e => { e.currentTarget.value = String(profile.maxMinutes); }}
              onInput={(e) =>
                updateProfile(profile.id, {
                  maxMinutes: Math.max(1, Number(e.currentTarget.value) || 30),
                })
              }
            />
          </div>
        </div>
      </div>

      <h2>{t('recorder.title')}</h2>
      <div class="card">
        {toggle('showRipples', 'options.record.ripples')}
        {toggle('showKeystrokes', 'options.record.keystrokes')}
        {toggle('showCameraBubble', 'options.record.camera')}
        <label style="display: block; margin-top: 10px;">{t('options.record.cameraCorner')}</label>
        <select
            id="camera-corner"
            value={cameraCorner}
            onChange={(e) => {
              const v = e.currentTarget.value;
              if (v !== 'custom') edit({ bubblePosition: CORNER_POSITIONS[v as BubbleCorner] });
            }}
          >
            {(Object.keys(CORNER_POSITIONS) as BubbleCorner[]).map((c) => (
              <option key={c} value={c}>{t(`options.record.corner.${c}`)}</option>
            ))}
            {cameraCorner === 'custom' && <option value="custom">{t('options.record.corner.custom')}</option>}
        </select>
        <div class="hint">{t('options.record.cameraCornerHint')}</div>
        {toggle('showTimestampOverlay', 'options.record.timestampOverlay')}
      </div>

      <h2>{t('editor.title')}</h2>
      <div class="card">
        {toggle('stampTimestampOnScreenshots', 'options.screenshot.timestampStamp')}
        {toggle('trackClickPath', 'options.screenshot.clickPath')}
        {toggle('captureConsoleErrors', 'options.console.capture')}
        <label for="capture-retention">{t('options.retention.label')}</label>
        <select id="capture-retention" value={settings.captureRetentionDays} aria-describedby="retention-hint"
          onChange={e => update({ ...settings, captureRetentionDays: retentionDays(Number(e.currentTarget.value)) })}>
          {[0, 1, 7, 30].map(days => (
            <option key={days} value={days}>{t('options.retention.' + days)}</option>
          ))}
        </select>
        <div class="hint" id="retention-hint">{t('options.retention.hint')}</div>
      </div>

      <h2>{t('keys.title')}</h2>
      <div class="card">
        {['visible', 'region'].map(mode => <p key={mode}>
          {t('popup.screenshot.' + mode)} · <kbd>{bindings.find(item => item.name === 'capture-' + mode)?.shortcut || t('keys.none')}</kbd>
        </p>)}
        <button onClick={() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}>{t('keys.open')}</button>
        <p class="hint">{t('keys.help')}</p>
      </div>
      {savedToast && <div class="toast">{t('options.saved')}</div>}
      {saveButton()}
      <AppFooter />
    </div>
  );
}
