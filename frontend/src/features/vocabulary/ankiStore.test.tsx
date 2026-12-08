import { act, renderHook, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import { demoStore } from '../../../tests/setup';
import { demoId } from '../../mocks/data';
import { ankiStorageKey, useAnkiStore } from './ankiStore';

const entry = { bucket: 'remembered', reviews: 2, updatedAt: '2026-12-08T01:00:00Z' };

it('isolates identities in the same tab, resets on logout, and never migrates shared legacy state', async () => {
  sessionStorage.setItem('lt:vocab-anki:v1', JSON.stringify({ word: entry }));
  const a = demoStore.users[demoId(900)].profile;
  const b = { ...a, userId: demoId(902), email: 'b@example.com' };
  function AccountStudy() {
    const { user, setUser, logout } = useAuth();
    const { records, mark } = useAnkiStore(user?.userId ?? null);
    return (
      <>
        <p>{user?.email || 'anonymous'}</p>
        <p>{records.word?.bucket || 'new'}</p>
        <button onClick={() => mark('word', 'remembered')}>Remember</button>
        <button onClick={() => setUser(b)}>Account B</button>
        <button onClick={() => setUser(a)}>Account A</button>
        <button onClick={() => void logout()}>Logout</button>
      </>
    );
  }
  const user = userEvent.setup();
  render(
    <AuthProvider>
      <AccountStudy />
    </AuthProvider>,
  );
  await screen.findByText(a.email);
  expect(screen.getByText('new')).toBeVisible();
  expect(sessionStorage.getItem('lt:vocab-anki:v1')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Remember' }));
  expect(screen.getByText('remembered')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Account B' }));
  expect(screen.getByText('new')).toBeVisible();
  expect(sessionStorage.getItem(ankiStorageKey(b.userId))).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Account A' }));
  expect(screen.getByText('remembered')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Logout' }));
  await screen.findByText('anonymous');
  expect(screen.getByText('new')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Remember' }));
  expect(screen.getByText('new')).toBeVisible();
});

it.each([
  '{broken',
  'null',
  '[]',
  '"text"',
  '{"word":null}',
  '{"word":{"bucket":"unknown","reviews":1,"updatedAt":"bad"}}',
])('ignores corrupt state %s and can save a valid review', (raw) => {
  sessionStorage.setItem(ankiStorageKey('a'), raw);
  const { result } = renderHook(() => useAnkiStore('a'));
  expect(result.current.records).toEqual({});
  act(() => result.current.mark('word', 'learning'));
  expect(result.current.records.word).toMatchObject({ bucket: 'learning', reviews: 1 });
});

it('retains valid entries, rejects invalid fields and refreshes only the current identity', () => {
  sessionStorage.setItem(
    ankiStorageKey('a'),
    JSON.stringify({
      good: entry,
      negative: { ...entry, reviews: -1 },
      fraction: { ...entry, reviews: 1.5 },
      date: { ...entry, updatedAt: 'not-a-date' },
    }),
  );
  const { result, rerender } = renderHook(({ id }: { id: string | null }) => useAnkiStore(id), {
    initialProps: { id: 'a' as string | null },
  });
  expect(Object.keys(result.current.records)).toEqual(['good']);
  rerender({ id: 'b' });
  expect(result.current.records).toEqual({});
  act(() => {
    sessionStorage.setItem(ankiStorageKey('a'), JSON.stringify({ other: entry }));
    window.dispatchEvent(new StorageEvent('storage', { key: ankiStorageKey('a') }));
  });
  expect(result.current.records).toEqual({});
  rerender({ id: 'a' });
  expect(Object.keys(result.current.records)).toEqual(['other']);
  act(() => result.current.resetAll());
  expect(result.current.records).toEqual({});
  expect(sessionStorage.getItem(ankiStorageKey('a'))).toBeNull();
});
