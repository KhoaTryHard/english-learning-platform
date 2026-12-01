import { useCallback, useEffect, useState } from 'react';

export type AnkiBucket = 'learning' | 'remembered';

export interface AnkiEntry {
  bucket: AnkiBucket;
  reviews: number;
  updatedAt: string;
}

export type AnkiMap = Record<string, AnkiEntry>;

const ANKI_STORAGE_KEY = 'lt:vocab-anki:v1';
const ANKI_EVENT = 'lt:vocab-anki-change';

function readAnkiMap(): AnkiMap {
  try {
    const raw = sessionStorage.getItem(ANKI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as AnkiMap) : {};
  } catch {
    return {};
  }
}

function writeAnkiMap(next: AnkiMap) {
  try {
    sessionStorage.setItem(ANKI_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Storage may be unavailable; in-memory state still updates. */
  }
  window.dispatchEvent(new CustomEvent(ANKI_EVENT));
}

export function useAnkiStore() {
  const [records, setRecords] = useState<AnkiMap>(readAnkiMap);

  useEffect(() => {
    const sync = () => setRecords(readAnkiMap());
    window.addEventListener(ANKI_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ANKI_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const mark = useCallback((vocabularyId: string, bucket: AnkiBucket) => {
    const current = readAnkiMap();
    const prev = current[vocabularyId];
    const next: AnkiMap = {
      ...current,
      [vocabularyId]: {
        bucket,
        reviews: (prev?.reviews ?? 0) + 1,
        updatedAt: new Date().toISOString(),
      },
    };
    writeAnkiMap(next);
    setRecords(next);
  }, []);

  const resetAll = useCallback(() => {
    try {
      sessionStorage.removeItem(ANKI_STORAGE_KEY);
    } catch {
      /* Ignore storage removal error. */
    }
    window.dispatchEvent(new CustomEvent(ANKI_EVENT));
    setRecords({});
  }, []);

  return { records, mark, resetAll };
}
