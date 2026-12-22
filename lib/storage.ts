import { snapshot } from './settingsDraft';
import { loadDesks, makeLink, matchesDesk, type Desk } from './desk';
import { retentionDays } from './captureRetention';
import { canLink, outcomes, unlinkMissing, type Retest } from './retests';
import type { HistoryEntry, ProjectProfile, Settings } from './types';

const SETTINGS_KEY = 'settings';
const HISTORY_KEY = 'history';
const HISTORY_LIMIT = 20;

export function defaultProfile(id = 'default'): ProjectProfile {
  return {
    id,
    name: 'Default',
    customerNo: '',
    emailTo: [],
    emailCc: [],
    domains: [],
    subjectPrefix: '[UsrHelper]',
    subfolder: 'UsrHelper',
    descriptionTemplate: '',
    clipMinutes: 5,
    maxMinutes: 30,
  };
}

export function defaultSettings(): Settings {
  return {
    reporter: { customerNo: '', company: '', firstName: '', lastName: '', anyDesk: '' },
    activeProfileId: 'default',
    profiles: [defaultProfile()],
    showCameraBubble: false,
    showKeystrokes: true,
    showRipples: true,
    showTimestampOverlay: true,
    stampTimestampOnScreenshots: true,
    captureRetentionDays: 0,
    trackClickPath: true,
    captureConsoleErrors: true,
  };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(SETTINGS_KEY);
  const settings = stored[SETTINGS_KEY] as Partial<Settings> | undefined;
  if (!settings) return defaultSettings();
  const merged = { ...defaultSettings(), ...settings };
  merged.captureRetentionDays = retentionDays(merged.captureRetentionDays);
  merged.reporter = { ...defaultSettings().reporter, ...settings.reporter };
  if (!merged.profiles?.length) merged.profiles = [defaultProfile()];
  merged.profiles = merged.profiles.map((p) => ({ customerNo: '', ...p }));
  if (!merged.profiles.some((p) => p.id === merged.activeProfileId)) {
    merged.activeProfileId = merged.profiles[0].id;
  }
  return merged;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  const stored = await chrome.storage.local.get(HISTORY_KEY);
  return (stored[HISTORY_KEY] as HistoryEntry[] | undefined) ?? [];
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  await navigator.locks.request('usrhelper-history', async () => {
    const history = await loadHistory();
    if (history.some(item => item.id === entry.id)) return;
    history.unshift(entry);
    await chrome.storage.local.set({ [HISTORY_KEY]: unlinkMissing(history.slice(0, HISTORY_LIMIT)) });
  });
}

export async function removeHistoryEntry(id: string): Promise<void> {
  await navigator.locks.request('usrhelper-history', async () => {
    const history = await loadHistory();
    await chrome.storage.local.set({ [HISTORY_KEY]: unlinkMissing(history.filter((e) => e.id !== id)) });
  });
}

export async function saveRetest(id: string, previous?: Retest, next?: Retest): Promise<boolean> {
  return navigator.locks.request('usrhelper-history', async () => {
    const history = await loadHistory();
    const entry = history.find(item => item.id === id);
    if (!entry || entry.retest?.originalId !== previous?.originalId || entry.retest?.outcome !== previous?.outcome) return false;
    if (next) {
      const settings = await loadSettings();
      if (!settings.profiles.some(p => p.id === entry.profileId) || !outcomes.includes(next.outcome) ||
          !canLink(history, entry, next.originalId)) return false;
      entry.retest = next;
    } else delete entry.retest;
    await chrome.storage.local.set({ [HISTORY_KEY]: history });
    return true;
  });
}

export async function saveTicket(id: string, previous: string | undefined, value: string): Promise<boolean> {
  const ticket = value.trim();
  if (ticket.length > 64 || /[\x00-\x1f\x7f]/.test(ticket)) return false;
  return navigator.locks.request('usrhelper-history', async () => {
    const history = await loadHistory();
    const entry = history.find(item => item.id === id);
    if (!entry || entry.ticket !== previous) return false;
    if (entry.ticket !== ticket) delete entry.ticketLink;
    if (ticket) entry.ticket = ticket;
    else delete entry.ticket;
    await chrome.storage.local.set({ [HISTORY_KEY]: history });
    return true;
  });
}

export function newId(): string {
  return crypto.randomUUID();
}

export async function ticketAction(row: HistoryEntry, desk: Desk, action: 'open' | 'save' | 'remove', value = '', retest?: HistoryEntry) {
  return navigator.locks.request('usrhelper-history', async () => {
    const history = await loadHistory();
    const entry = history.find(r => r.id === row.id);
    const project = row.profileId;
    if (!entry || !project || !entry.ticket || entry.ticket !== row.ticket || entry.profileId !== project ||
        snapshot(entry.ticketLink) !== snapshot(row.ticketLink)) return false;
    if (action === 'remove') delete entry.ticketLink;
    else {
      const current = (await loadDesks())[project];
      if (!current || snapshot(current) !== snapshot(desk) ||
          !(await loadSettings()).profiles.some(p => p.id === project)) return false;
      if (action === 'open') {
        if (!entry.ticketLink || !matchesDesk(project, current, entry.ticketLink)) return false;
        if (retest) {
          const followUp = history.find(r => r.id === retest.id);
          if (!followUp || followUp.profileId !== project || followUp.retest?.originalId !== entry.id ||
              followUp.retest.outcome !== retest.retest?.outcome) return false;
        }
        await chrome.tabs.create({ url: entry.ticketLink.url });
        return true;
      }
      const link = makeLink(project, current, value);
      if (!link) return false;
      entry.ticketLink = link;
    }
    await chrome.storage.local.set({ [HISTORY_KEY]: history });
    return true;
  });
}
