import { api } from '../../shared/api/platform';

const channelName = 'linguatrack:session-change';

export function restoreSession(signal: AbortSignal) {
  return api.currentUser(signal);
}

function openChannel() {
  try {
    return new BroadcastChannel(channelName);
  } catch {
    return null;
  }
}

// Only signal a change. The server determines the new identity in every tab.
export function notifySessionChange() {
  // MSW's demo database is scoped to one tab and has no shared session cookie.
  if (import.meta.env.DEV && import.meta.env.MODE === 'demo') return;
  const channel = openChannel();
  if (channel) {
    channel.postMessage('changed');
    channel.close();
    return;
  }
  try {
    localStorage.setItem(channelName, crypto.randomUUID());
  } catch {
    // Storage may be blocked. The receiver also rechecks on focus in this case.
  }
}

export function watchSession(onChange: () => void) {
  const channel = openChannel();
  const storage = (event: StorageEvent) => {
    if (event.key === channelName) onChange();
  };
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) onChange();
  };
  if (channel) channel.onmessage = onChange;
  else {
    try {
      localStorage.getItem(channelName);
    } catch {
      window.addEventListener('focus', onChange);
    }
  }
  window.addEventListener('storage', storage);
  window.addEventListener('pageshow', restore);
  return () => {
    channel?.close();
    window.removeEventListener('storage', storage);
    window.removeEventListener('pageshow', restore);
    window.removeEventListener('focus', onChange);
  };
}
