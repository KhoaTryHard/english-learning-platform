import { setupWorker } from 'msw/browser';
import { createBrowserDemoStore, DEMO_SEED_VERSION, demoId } from './data';
import type { DemoStore } from './data';
import { createHandlers } from './handlers';
import { ankiStorageKey, discardLegacyAnkiStore } from '../features/vocabulary/ankiStore';

export const DEMO_STORAGE_KEY = 'lt:demo:v2';

export async function startDemo() {
  discardLegacyAnkiStore();
  let store: DemoStore;
  let upgraded = false;
  try {
    const stored = sessionStorage.getItem(DEMO_STORAGE_KEY);
    const parsed = stored ? (JSON.parse(stored) as DemoStore) : null;
    if (parsed && parsed.seedVersion === DEMO_SEED_VERSION) {
      store = parsed;
    } else {
      store = await createBrowserDemoStore();
      if (parsed?.currentUserId && store.users[parsed.currentUserId]) {
        store.currentUserId = parsed.currentUserId;
      }
      upgraded = true;
    }
  } catch {
    store = await createBrowserDemoStore();
    upgraded = true;
  }
  if (upgraded) {
    const now = new Date().toISOString();
    const seededAnki = {
      [demoId(301)]: { bucket: 'remembered', reviews: 3, updatedAt: now },
      [demoId(303)]: { bucket: 'remembered', reviews: 2, updatedAt: now },
      [demoId(308)]: { bucket: 'remembered', reviews: 1, updatedAt: now },
      [demoId(302)]: { bucket: 'learning', reviews: 2, updatedAt: now },
      [demoId(304)]: { bucket: 'learning', reviews: 1, updatedAt: now },
    };
    sessionStorage.setItem(ankiStorageKey(demoId(900)), JSON.stringify(seededAnki));
  }
  const persist = () => sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  persist();
  const worker = setupWorker(...createHandlers(store, persist));
  await worker.start({
    quiet: true,
    onUnhandledRequest(request, print) {
      if (new URL(request.url).pathname.startsWith('/api/')) print.error();
    },
  });
}
