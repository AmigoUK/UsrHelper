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
  draft?: {
    fields?: import('./reportFields').Answers;
    pair?: { blob: Blob; layers: import('./annotations/model').Annotation[]; captions: string[]; reversed: boolean };
    layers: import('./annotations/model').Annotation[];
    description: string;
    omit: import('./reportContext').Exclusions;
    omitDetails: boolean;
    fingerprint: string;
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


export interface DraftSummary { id: string; until: number; bytes: number; open: boolean }

export async function listDrafts(remove?: string) {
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
        const { id, draft, blob } = cursor.value as CaptureRecord;
        const open = active.has(id);
        if (draft) {
          if (!open && (id === remove || draft.until <= Date.now())) cursor.delete();
          else drafts.push({ id, until: draft.until, bytes: blob.size + (draft.pair?.blob.size ?? 0), open });
        }
        cursor.continue();
      };
    });
    return drafts.sort((a, b) => a.until - b.until);
  } finally { db.close(); }
}
