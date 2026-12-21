import { useEffect, useState } from 'preact/hooks';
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

export function OptionsApp() {
  const { t, lang, setLang } = useT();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [pending, setPending] = useState<SharedProfile | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  /** Where the camera bubble sits: a corner, or 'custom' after dragging it on a page. */
  const [cameraCorner, setCameraCorner] = useState<BubbleCorner | 'custom'>('bottom-left');

  useEffect(() => {
    void loadSettings().then(setSettings);
    // The position lives in local storage (it is per device): the bubble writes it when dragged.
    const read = () =>
      void chrome.storage.local
        .get(BUBBLE_POSITION_KEY)
        .then((v) => setCameraCorner(cornerOf(parsePosition(v[BUBBLE_POSITION_KEY])) ?? 'custom'))
        .catch(() => {});
    read();
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && BUBBLE_POSITION_KEY in changes) read();
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const chooseCameraCorner = (corner: BubbleCorner) => {
    setCameraCorner(corner);
    void chrome.storage.local.set({ [BUBBLE_POSITION_KEY]: CORNER_POSITIONS[corner] }).then(() => {
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 1500);
    });
  };

  if (!settings) return null;

  const persist = (next: Settings) => {
    setSettings(next);
    void saveSettings(next).then(() => {
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 1500);
    });
  };

  const updateProfile = (id: string, patch: Partial<ProjectProfile>) => {
    persist({
      ...settings,
      profiles: settings.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const addProfile = () => {
    const profile = defaultProfile(newId());
    profile.name = `Profile ${settings.profiles.length + 1}`;
    persist({ ...settings, profiles: [...settings.profiles, profile], activeProfileId: profile.id });
  };

  const deleteProfile = (id: string) => {
    if (settings.profiles.length <= 1) return;
    const profiles = settings.profiles.filter((p) => p.id !== id);
    persist({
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

  /** Reads the picked file; nothing is stored until the user confirms below. */
  async function pickProfileFile(file: File | null) {
    setImportError(null);
    setPending(null);
    if (!file) return;
    const result = parseProfileFile(await file.text());
    if (result.ok) setPending(result.profile);
    else setImportError(result.error);
  }

  function confirmImport() {
    if (!settings || !pending) return;
    const profile: ProjectProfile = { id: newId(), ...pending };
    persist({ ...settings, profiles: [...settings.profiles, profile], activeProfileId: profile.id });
    setPending(null);
  }

  const toggle = (key: keyof Settings, label: string) => (
    <label class="toggle">
      <input
        type="checkbox"
        checked={settings[key] as boolean}
        onChange={(e) => persist({ ...settings, [key]: e.currentTarget.checked })}
      />
      {t(label)}
    </label>
  );

  return (
    <div style="max-width: 720px; margin: 0 auto; padding: 24px 16px 0;">
      <h1>
        {t('options.title')}
        <AppVersion />
      </h1>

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
              onChange={(e) =>
                persist({ ...settings, reporter: { ...settings.reporter, customerNo: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.company')}</label>
            <input
              type="text"
              value={settings.reporter.company}
              onChange={(e) =>
                persist({ ...settings, reporter: { ...settings.reporter, company: e.currentTarget.value } })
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
              onChange={(e) =>
                persist({ ...settings, reporter: { ...settings.reporter, firstName: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.lastName')}</label>
            <input
              type="text"
              value={settings.reporter.lastName}
              onChange={(e) =>
                persist({ ...settings, reporter: { ...settings.reporter, lastName: e.currentTarget.value } })
              }
            />
          </div>
          <div>
            <label>{t('options.reporter.anyDesk')}</label>
            <input
              type="text"
              value={settings.reporter.anyDesk}
              onChange={(e) =>
                persist({ ...settings, reporter: { ...settings.reporter, anyDesk: e.currentTarget.value } })
              }
            />
          </div>
        </div>
        <div class="hint">{t('options.reporter.hint')}</div>
      </div>

      <h2>{t('options.profiles.title')}</h2>
      {settings.profiles.map((profile) => (
        <div class="card" key={profile.id}>
          <div class="row">
            <div>
              <label>{t('options.profiles.name')}</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => updateProfile(profile.id, { name: e.currentTarget.value })}
              />
            </div>
            <div style="flex: 0 0 auto; display: flex; gap: 8px; align-items: flex-end; padding-top: 18px;">
              <label class="toggle" style="margin: 0;">
                <input
                  type="radio"
                  name="activeProfile"
                  checked={settings.activeProfileId === profile.id}
                  onChange={() => persist({ ...settings, activeProfileId: profile.id })}
                />
                {t('options.profiles.active')}
              </label>
              <button onClick={() => void exportProfile(profile)}>{t('options.profiles.export')}</button>
              <button
                class="danger"
                disabled={settings.profiles.length <= 1}
                onClick={() => deleteProfile(profile.id)}
              >
                {t('options.profiles.delete')}
              </button>
            </div>
          </div>

          <label>{t('options.email.to')}</label>
          <input
            type="text"
            placeholder="dev@example.com, qa@example.com"
            value={profile.emailTo.join(', ')}
            onChange={(e) => updateProfile(profile.id, { emailTo: emailList(e.currentTarget.value) })}
          />

          <label>{t('options.email.cc')}</label>
          <input
            type="text"
            placeholder="manager@example.com"
            value={profile.emailCc.join(', ')}
            onChange={(e) => updateProfile(profile.id, { emailCc: emailList(e.currentTarget.value) })}
          />

          <label>{t('options.console.domains')}</label>
          <input
            type="text"
            placeholder="app.example.com, *.staging.example.com, localhost"
            value={(profile.domains ?? []).join(', ')}
            onChange={(e) => updateProfile(profile.id, { domains: parseDomainList(e.currentTarget.value) })}
          />
          <div class="hint">{t('options.console.domainsHint')}</div>

          <div class="row">
            <div>
              <label>{t('options.email.subjectPrefix')}</label>
              <input
                type="text"
                value={profile.subjectPrefix}
                onChange={(e) => updateProfile(profile.id, { subjectPrefix: e.currentTarget.value })}
              />
            </div>
            <div>
              <label>{t('options.folder.label')}</label>
              <input
                type="text"
                value={profile.subfolder}
                onChange={(e) => updateProfile(profile.id, { subfolder: e.currentTarget.value })}
              />
            </div>
          </div>
          <div class="hint">{t('options.folder.hint')}</div>

          <label>{t('options.template.label')}</label>
          <textarea
            rows={3}
            value={profile.descriptionTemplate}
            onChange={(e) =>
              updateProfile(profile.id, { descriptionTemplate: e.currentTarget.value })
            }
          />
          <div class="hint">{t('options.template.hint')}</div>

          <div class="row">
            <div>
              <label>{t('options.record.clipMinutes')}</label>
              <input
                type="number"
                min={1}
                max={30}
                value={profile.clipMinutes}
                onChange={(e) =>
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
                value={profile.maxMinutes}
                onChange={(e) =>
                  updateProfile(profile.id, {
                    maxMinutes: Math.max(1, Number(e.currentTarget.value) || 30),
                  })
                }
              />
            </div>
          </div>
        </div>
      ))}
      <div class="row" style="gap: 8px;">
        <button style="flex: 0 0 auto;" onClick={addProfile}>{t('options.profiles.add')}</button>
        <label class="button-like" style="flex: 0 0 auto;">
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

      <h2>{t('recorder.title')}</h2>
      <div class="card">
        {toggle('showRipples', 'options.record.ripples')}
        {toggle('showKeystrokes', 'options.record.keystrokes')}
        {toggle('showCameraBubble', 'options.record.camera')}
        <label style="display: block; margin-top: 10px;">{t('options.record.cameraCorner')}</label>
        <select
            value={cameraCorner}
            onChange={(e) => {
              const v = e.currentTarget.value;
              if (v !== 'custom') chooseCameraCorner(v as BubbleCorner);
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
      </div>

      {savedToast && <div class="toast">{t('options.saved')}</div>}
      <AppFooter />
    </div>
  );
}
