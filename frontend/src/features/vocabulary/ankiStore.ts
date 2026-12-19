import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

export type AnkiBucket = 'learning' | 'remembered';

export interface AnkiEntry {
  bucket: AnkiBucket;
  reviews: number;
  updatedAt: string;
}

export type AnkiMap = Record<string, AnkiEntry>;

const LEGACY_KEY = 'lt:vocab-anki:v1';
const ANKI_EVENT = 'lt:vocab-anki-change';
const memoryFallback = new Map<string, string>();

export const ankiStorageKey = (userId: string) => `lt:vocab-anki:v2:${encodeURIComponent(userId)}`;

export function discardLegacyAnkiStore() {
  try {
    sessionStorage.removeItem(LEGACY_KEY);
  } catch {
    /* Never read or migrate the shared legacy data, even if storage is unavailable. */
  }
}

function readStored(key: string | null): string | null {
  if (!key) return null;
  if (memoryFallback.has(key)) return memoryFallback.get(key)!;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

function parseRecords(raw: string | null): AnkiMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, entry]: [string, unknown]) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
        const value = entry as Record<string, unknown>;
        return (
          (value.bucket === 'learning' || value.bucket === 'remembered') &&
          typeof value.reviews === 'number' &&
          Number.isSafeInteger(value.reviews) &&
          value.reviews >= 0 &&
          typeof value.updatedAt === 'string' &&
          Number.isFinite(Date.parse(value.updatedAt))
        );
      }),
    );
  } catch {
    return {};
  }
}

function notify() {
  window.dispatchEvent(new Event(ANKI_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(ANKI_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(ANKI_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useAnkiStore(userId: string | null) {
  const key = userId ? ankiStorageKey(userId) : null;
  const snapshot = useCallback(() => readStored(key), [key]);
  const raw = useSyncExternalStore(subscribe, snapshot);
  const records = useMemo(() => parseRecords(raw), [raw]);
  useEffect(discardLegacyAnkiStore, []);

  const mark = useCallback(
    (vocabularyId: string, bucket: AnkiBucket) => {
      if (!key) return;
      const current = parseRecords(readStored(key));
      const next: AnkiMap = {
        ...current,
        [vocabularyId]: {
          bucket,
          reviews: (current[vocabularyId]?.reviews ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        },
      };
      const serialized = JSON.stringify(next);
      try {
        sessionStorage.setItem(key, serialized);
        memoryFallback.delete(key);
      } catch {
        memoryFallback.set(key, serialized);
      }
      notify();
    },
    [key],
  );

  const resetAll = useCallback(() => {
    if (!key) return;
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* The in-memory fallback is cleared below if storage is unavailable. */
    }
    memoryFallback.delete(key);
    notify();
  }, [key]);

  return { records, mark, resetAll };
}
