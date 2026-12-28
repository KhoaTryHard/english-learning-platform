import { ToastProvider } from '../../shared/ui/Primitives';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { demoStore, server } from '../../../tests/setup';
import { demoId, vocabulary } from '../../mocks/data';
import { api } from '../../shared/api/platform';
import * as transport from '../../shared/api/client';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import { LearningProvider } from '../learning-setup/LearningProvider';
import { VocabularyPage } from './VocabularyPage';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function AccountCollection() {
  const { user, setUser } = useAuth();
  return (
    <>
      <p>{user?.email || 'anonymous'}</p>
      <button
        onClick={() => {
          demoStore.currentUserId = demoId(902);
          setUser(demoStore.users[demoId(902)].profile);
        }}
      >
        Account B
      </button>
      <LearningProvider key={user?.userId} userId={user?.userId}>
        <VocabularyPage />
      </LearningProvider>
    </>
  );
}

function show() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <AuthProvider>
          <AccountCollection />
        </AuthProvider>
      </MemoryRouter>
    </ToastProvider>,
  );
}

function accounts() {
  const a = demoId(900),
    b = demoId(902);
  demoStore.users[b] = {
    ...demoStore.users[a],
    profile: { ...demoStore.users[a].profile, userId: b, email: 'import-b@example.com' },
  };
  for (const id of [a, b]) {
    demoStore.saved[id] = [];
    demoStore.setups[id] = {
      courseId: demoId(1),
      updatedAt: new Date().toISOString(),
    };
  }
  return { a, b };
}

function watchSaves() {
  const saves: { userId: string | null; vocabularyId: string }[] = [];
  server.use(
    http.put('*/api/v1/me/vocabulary/:id', ({ params }) => {
      saves.push({ userId: demoStore.currentUserId, vocabularyId: String(params.id) });
      return HttpResponse.json({
        vocabularyId: params.id,
        availability: 'UNAVAILABLE',
        addedAt: new Date().toISOString(),
        content: null,
      });
    }),
  );
  return saves;
}

it('does not save A import into B after a held lesson read completes following account change', async () => {
  const { b } = accounts();
  const release = deferred<void>();
  const reached = deferred<void>();
  const originalLesson = api.lesson;
  const reads: Promise<unknown>[] = [];
  vi.spyOn(api, 'lesson').mockImplementation((id, signal) => {
    const read = originalLesson(id, signal).then(async (result) => {
      // Deliberately ignore cancellation after receiving the result: the lifetime gate must hold too.
      reached.resolve();
      await release.promise;
      return result;
    });
    reads.push(read);
    return read;
  });
  const saves = watchSaves();
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await reached.promise;
  await user.click(screen.getByRole('button', { name: 'Account B' }));
  await screen.findByText('import-b@example.com');
  await screen.findByText('Bạn chưa lưu từ nào.');
  await act(async () => {
    release.resolve();
    await Promise.all(reads);
  });
  // Let an erroneous continuation finish its real mocked HTTP writes before inspecting B's store.
  await waitFor(() =>
    expect(
      screen.getByRole('button', {
        name: 'Lấy từ vựng từ khóa học',
      }),
    ).toBeEnabled(),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
  expect(saves).toEqual([]);
  expect(demoStore.saved[b]).toEqual([]);
  expect(screen.queryByText(/Đã thêm/)).not.toBeInTheDocument();
});

it('does not dispatch vocabulary writes when A leaves while CSRF is pending', async () => {
  accounts();
  const release = deferred<void>();
  const reached = deferred<void>();
  const saves = watchSaves();
  server.use(
    http.get('*/api/v1/auth/csrf', async () => {
      reached.resolve();
      await release.promise;
      return HttpResponse.json({ csrfToken: demoStore.csrfToken, headerName: 'X-CSRF-Token' });
    }),
  );
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await reached.promise;
  await user.click(screen.getByRole('button', { name: 'Account B' }));
  await screen.findByText('import-b@example.com');
  await act(async () => {
    release.resolve();
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
  expect(saves).toEqual([]);
  expect(screen.queryByText(/Đã thêm/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lấy từ vựng từ khóa học' })).toBeEnabled();
});

it('aborts a pending vocabulary write when the collection unmounts', async () => {
  accounts();
  const reached = deferred<AbortSignal>();
  const release = deferred<unknown>();
  const originalRequest = transport.request;
  vi.spyOn(transport, 'request').mockImplementation((path, config) => {
    if (path.startsWith('/me/vocabulary/') && config?.method === 'PUT') {
      reached.resolve(config.signal as AbortSignal);
      return release.promise as ReturnType<typeof transport.request>;
    }
    return originalRequest(path, config);
  });
  const user = userEvent.setup();
  const view = show();
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  const signal = await reached.promise;
  expect(signal.aborted).toBe(false);
  view.unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => {
    release.resolve(undefined);
  });
});

it('imports the current account course normally and skips its existing saved words', async () => {
  const { a, b } = accounts();
  const word = vocabulary[0];
  demoStore.saved[a] = [
    {
      vocabularyId: word.vocabularyId,
      addedAt: new Date().toISOString(),
      availability: 'AVAILABLE',
      content: {
        word: word.word,
        meaning: word.meaning,
        phonetic: word.phonetic,
        example: word.example,
      },
    },
  ];
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await screen.findByText('Đã thêm 6 từ của khóa Tiếng Anh B1.');
  const expected = vocabulary
    .filter((entry) => entry.courseId === demoId(1))
    .map((entry) => entry.vocabularyId)
    .sort();
  expect(demoStore.saved[a].map((entry) => entry.vocabularyId).sort()).toEqual(expected);
  expect(demoStore.saved[b]).toEqual([]);
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await screen.findByText('Sổ từ đã có đủ từ vựng của khóa Tiếng Anh B1.');
});

it('imports a word repeated across lessons once and skips one already saved from another lesson', async () => {
  const { a } = accounts();
  const [known, repeated] = vocabulary;
  const { word, meaning, phonetic, example } = known;
  // Saved earlier under a different lesson's vocabulary ID.
  demoStore.saved[a] = [
    {
      vocabularyId: demoId(1999),
      addedAt: new Date().toISOString(),
      availability: 'AVAILABLE',
      content: { word: word.toUpperCase(), meaning, phonetic, example },
    },
  ];
  const originalLesson = api.lesson;
  let lessons = 0;
  vi.spyOn(api, 'lesson').mockImplementation(async (id, signal) => {
    const result = await originalLesson(id, signal);
    const copyId = demoId(1900 + ++lessons);
    return { ...result, vocabulary: [...result.vocabulary, { ...repeated, vocabularyId: copyId }] };
  });
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await screen.findByText('Đã thêm 6 từ của khóa Tiếng Anh B1.');
  expect(lessons).toBeGreaterThan(1);
  const words = demoStore.saved[a].map((entry) => entry.content!.word.toLowerCase());
  expect(words).toHaveLength(7);
  expect(new Set(words).size).toBe(7);
  await user.click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await screen.findByText('Sổ từ đã có đủ từ vựng của khóa Tiếng Anh B1.');
  expect(demoStore.saved[a]).toHaveLength(7);
});

it('reports the confirmed count when only some words could be saved', async () => {
  accounts();
  let calls = 0;
  server.use(
    http.put('*/api/v1/me/vocabulary/:id', ({ params }) => {
      if (++calls === 1) return HttpResponse.error();
      return HttpResponse.json({
        vocabularyId: params.id,
        availability: 'UNAVAILABLE',
        addedAt: new Date().toISOString(),
        content: null,
      });
    }),
  );
  show();
  await userEvent
    .setup()
    .click(await screen.findByRole('button', { name: 'Lấy từ vựng từ khóa học' }));
  await screen.findByText(/Đã xác nhận lưu 6\/7 từ/);
  expect(calls).toBe(7);
  expect(screen.queryByText(/Đã thêm/)).not.toBeInTheDocument();
});
