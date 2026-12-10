import { getCsrf, request } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';

// A write may be waiting for CSRF when its account leaves this collection.
// Check again after that await, then let the existing transport abort the request.
async function write<T>(id: string, method: 'PUT' | 'DELETE', signal: AbortSignal) {
  signal.throwIfAborted();
  const token = await getCsrf();
  signal.throwIfAborted();
  return request<T>(`/me/vocabulary/${encodeURIComponent(id)}`, {
    method,
    signal,
    headers: { 'X-CSRF-Token': token },
  });
}

export const saveWord = (id: string, signal: AbortSignal) =>
  write<Schema<'SavedVocabulary'>>(id, 'PUT', signal);

export const removeWord = (id: string, signal: AbortSignal) => write<void>(id, 'DELETE', signal);
