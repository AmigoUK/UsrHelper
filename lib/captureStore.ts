import { expiredCapture, openCaptureIds, retentionDays } from './captureRetention';
import type { ClickPathEntry, ConsoleErrorEntry } from './types';

/**
 * IndexedDB store for captured images and page context, shared between the
 * background service worker (writer) and the editor page (reader) — both run
 * on the extension origin. Blobs are too large for chrome.storage.
 */

const DB_NAME = 'usrhelper';
const STORE = 'captures';
const DB_VERSION = 1;

export interface CaptureRecord {
  frame?: { caption: string };
  partial?: { requested: number; captured: number };
  draft?: {
    label?: string;
    edited?: number;
    revision?: string;
    responses?: import('./questions').Answer[];
    fields?: import('./reportFields').Answers;
    pair?: { blob: Blob; layers: import('./annotations/model').Annotation[]; captions: string[]; reversed: boolean };
    layers: import('./annotations/model').Annotation[];
    description: string;
    omit: import('./reportContext').Exclusions;
    omitDetails: boolean;
    fingerprint: string;
    projectContext?: string;
    until: number;
  };
  profileId?: string;
  id: string;
  blob: Blob;
  pageUrl: string;
  pageTitle: string;
  capturedAt: string; // ISO
  clickPath: ClickPathEntry[];
  consoleErrors: ConsoleErrorEntry[];
  mode: 'visible' | 'fullpage' | 'region' | 'import';
  /** Region origin in CSS px (region mode only). */
  regionOrigin?: { x: number; y: number };
  devicePixelRatio: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class DraftConflict extends Error {}

// The check and the mutation share a transaction across editor tabs.
// A missing revision on an existing legacy draft differs from a missing row.
export async function changeDraft(previous: CaptureRecord, next?: CaptureRecord) {
  const id = next?.id ?? previous.id;
  const create = id !== previous.id;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const request = store.get(id);
      let conflict = false;
      tx.oncomplete = () => conflict ? reject(new DraftConflict()) : resolve();
      tx.onabort = () => reject(tx.error);
      request.onsuccess = () => {
        const current = request.result as CaptureRecord | undefined;
        if (create ? !!current : (!current?.draft || current.draft.until <= Date.now() ||
          current.draft.revision !== previous.draft?.revision)) {
          conflict = true;
          return;
        }
        if (next) store.put(next);
        else store.delete(id);
      };
    });
  } finally { db.close(); }
}

export async function releaseEditor(record: CaptureRecord, tabId?: number) {
  if ((await activeEditors(tabId)).has(record.id)) return false;
  if (record.draft) await changeDraft(record);
  else if (!record.id.startsWith('draft-')) await deleteCapture(record.id);
  return true;
}

export async function putCapture(record: CaptureRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getCapture(id: string): Promise<CaptureRecord | undefined> {
  const db = await openDb();
  const record = await new Promise<CaptureRecord | undefined>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result as CaptureRecord | undefined);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return record;
}

export async function deleteCapture(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Check actual tabs rather than relying on session storage across a restart. */
async function activeEditors(exceptTab?: number) {
  const tabs = await chrome.tabs.query({});
  return openCaptureIds(tabs, chrome.runtime.getURL('/editor.html'), exceptTab);
}

/** Closing or saving one tab must not break Reload in a second copy. */
export async function releaseCapture(id: string, tabId?: number): Promise<void> {
  if (!(await activeEditors(tabId)).has(id)) await deleteCapture(id);
}

/** Run on user activity, without an alarm permission or a background timer.
 * Iterate one record at a time so large screenshot blobs never accumulate. */
export async function cleanupCaptures(days: unknown): Promise<void> {
  if (!retentionDays(days)) return;
  const db = await openDb();
  try {
    const protectedIds = await activeEditors();
    const now = Date.now();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const request = tx.objectStore(STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (!cursor.value?.draft && typeof cursor.key === 'string' && !protectedIds.has(cursor.key) &&
            expiredCapture(cursor.value?.capturedAt, days, now)) {
          cursor.delete();
        }
        cursor.continue();
      };
    });
  } finally {
    db.close();
  }
}


export interface DraftSummary { label?: string; edited?: number; profileId?: string; revision?: string; id: string; until: number; bytes: number; open: boolean }

export async function listDrafts(remove?: DraftSummary) {
  const active = await activeEditors();
  const db = await openDb();
  const drafts: DraftSummary[] = [];
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const request = tx.objectStore(STORE).openCursor(IDBKeyRange.bound('draft-', 'draft.'));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const { id, draft, blob, profileId } = cursor.value as CaptureRecord;
        const open = active.has(id);
        if (draft) {
          if (!open && ((id === remove?.id && draft.revision === remove.revision) || draft.until <= Date.now())) cursor.delete();
          else drafts.push({ id, profileId, label: draft.label, edited: draft.edited, revision: draft.revision, until: draft.until, bytes: blob.size + (draft.pair?.blob.size ?? 0), open });
        }
        cursor.continue();
      };
    });
    return drafts.sort((a, b) => (b.edited ?? 0) - (a.edited ?? 0) || a.until - b.until);
  } finally { db.close(); }
}
