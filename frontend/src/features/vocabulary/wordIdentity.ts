import type { Schema } from '../../shared/api/client';
import type { AnkiMap } from './ankiStore';

type SavedWord = Schema<'SavedVocabulary'>;

/** Mirrors the backend's Input.norm so both sides agree on what counts as the same text. */
export const normalizeText = (text: string) =>
  text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Each lesson owns its vocabulary rows, so one word taught in several lessons has several IDs.
 * Learners see it as one word; the same spelling with another meaning stays separate.
 */
export const wordKey = ({ word, meaning }: { word: string; meaning: string }) =>
  JSON.stringify([normalizeText(word), normalizeText(meaning)]);

export const savedWordKey = (saved: SavedWord) =>
  saved.content ? wordKey(saved.content) : saved.vocabularyId;

/**
 * Collapses saved copies of one word, keeping list order. The most recently reviewed copy
 * represents the word so that its review state is preserved.
 */
export function uniqueSavedWords(saved: SavedWord[], records: AnkiMap): SavedWord[] {
  const reviewedAt = (word: SavedWord) =>
    Date.parse(records[word.vocabularyId]?.updatedAt ?? '') || 0;
  const byKey = new Map<string, SavedWord>();
  for (const word of saved) {
    const key = savedWordKey(word);
    const current = byKey.get(key);
    if (!current || reviewedAt(word) > reviewedAt(current)) byKey.set(key, word);
  }
  return [...byKey.values()];
}
