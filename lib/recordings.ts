"use client";

import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "./account";

/**
 * Practice recordings, kept only in this browser (IndexedDB) so people can listen back.
 * They are never uploaded for storage: the coach hears them once, and that's it.
 */

const DB_NAME = "speech-analyzer";
const STORE = "recordings";
// Oldest recordings are removed past this, so the browser's storage doesn't fill up.
const KEEP_AT_MOST = 50;

export interface StoredRecording {
  sessionId: string;
  blob: Blob;
  savedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("This browser can't keep recordings."));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "sessionId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open this device's storage."));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? request.error);
      tx.onabort = () => reject(tx.error ?? new Error("Storage was interrupted."));
    });
  } finally {
    db.close();
  }
}

export async function getRecording(sessionId: string): Promise<StoredRecording | null> {
  try {
    return (await withStore<StoredRecording | undefined>("readonly", (s) => s.get(sessionId))) ?? null;
  } catch {
    return null;
  }
}

export async function listRecordingIds(): Promise<string[]> {
  try {
    const keys = await withStore<IDBValidKey[]>("readonly", (s) => s.getAllKeys());
    return keys.map(String);
  } catch {
    return [];
  }
}

/** Saves a practice recording for replay, if the person keeps recordings. Never throws. */
export async function saveRecording(sessionId: string, blob: Blob): Promise<boolean> {
  if (!keepRecordingsNow()) return false;
  try {
    await withStore("readwrite", (s) => s.put({ sessionId, blob, savedAt: new Date().toISOString() } satisfies StoredRecording));
    await pruneRecordings();
    return true;
  } catch (err) {
    console.warn("Could not keep this recording on the device:", err);
    return false;
  }
}

async function pruneRecordings(): Promise<void> {
  const all = await withStore<StoredRecording[]>("readonly", (s) => s.getAll());
  if (all.length <= KEEP_AT_MOST) return;
  const oldest = all.sort((a, b) => a.savedAt.localeCompare(b.savedAt)).slice(0, all.length - KEEP_AT_MOST);
  for (const r of oldest) await withStore("readwrite", (s) => s.delete(r.sessionId));
}

export async function deleteRecording(sessionId: string): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.delete(sessionId));
  } catch {
    // Nothing kept, or storage unavailable: nothing to delete.
  }
  window.dispatchEvent(new Event(RECORDINGS_EVENT));
}

export async function clearRecordings(): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.clear());
  } catch {
    // Storage unavailable: nothing to clear.
  }
  window.dispatchEvent(new Event(RECORDINGS_EVENT));
}

/* ---------------- "Keep my recordings on this device" ---------------- */

const KEEP_KEY = "speech-analyzer:keep-recordings";
const RECORDINGS_EVENT = "speech-analyzer:recordings-change";

function keepRecordingsNow(): boolean {
  return readLocal<boolean>(KEEP_KEY, true) !== false;
}

/** On by default. Turning it off stops keeping new recordings; existing ones stay until deleted. */
export function useKeepRecordings(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(keepRecordingsNow()), []);
  return [
    on,
    (value: boolean) => {
      setOn(value);
      writeLocal(KEEP_KEY, value);
    },
  ];
}

/** How many recordings this device is keeping, kept up to date. */
export function useRecordingCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const update = () => void listRecordingIds().then((ids) => setCount(ids.length));
    update();
    window.addEventListener(RECORDINGS_EVENT, update);
    return () => window.removeEventListener(RECORDINGS_EVENT, update);
  }, []);
  return count;
}

/** The recording for a session, as a playable URL. undefined while loading, null if not on this device. */
export function useRecording(sessionId: string): { url: string; blob: Blob } | null | undefined {
  const [state, setState] = useState<{ url: string; blob: Blob } | null | undefined>(undefined);
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    const load = () =>
      void getRecording(sessionId).then((r) => {
        if (cancelled) return;
        if (url) URL.revokeObjectURL(url);
        url = r ? URL.createObjectURL(r.blob) : null;
        setState(r && url ? { url, blob: r.blob } : null);
      });
    load();
    window.addEventListener(RECORDINGS_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(RECORDINGS_EVENT, load);
      if (url) URL.revokeObjectURL(url);
    };
  }, [sessionId]);
  return state;
}
