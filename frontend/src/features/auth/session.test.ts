import { http, HttpResponse } from 'msw';
import { server, demoStore } from '../../../tests/setup';
import { demoId } from '../../mocks/data';
import { restoreSession, watchSession } from './session';

it('restores Admin without a tab hint and ignores stale identity on account change', async () => {
  demoStore.currentUserId = demoId(901);
  const signal = new AbortController().signal;
  await expect(restoreSession(signal)).resolves.toMatchObject({ role: 'ADMIN' });
  sessionStorage.setItem('linguatrack:admin-hint:v1', demoId(901));
  demoStore.currentUserId = demoId(900);
  await expect(restoreSession(signal)).resolves.toMatchObject({ role: 'LEARNER' });
  sessionStorage.removeItem('linguatrack:admin-hint:v1');
});

it.each([401, 403, 503])('never falls back to an Admin lookup on %i', async (status) => {
  let calls = 0;
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({}, { status })),
    http.get('*/api/v1/admin/users/:id', () => {
      calls++;
      return HttpResponse.json(demoStore.users[demoId(901)].profile);
    }),
  );
  await expect(restoreSession(new AbortController().signal)).rejects.toMatchObject({ status });
  expect(calls).toBe(0);
});

it('listens for session signals only while mounted', () => {
  let calls = 0;
  const stop = watchSession(() => {
    calls++;
  });
  const signal = () =>
    window.dispatchEvent(new StorageEvent('storage', { key: 'linguatrack:session-change' }));
  signal();
  stop();
  signal();
  expect(calls).toBe(1);
});
