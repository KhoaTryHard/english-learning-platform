import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { demoStore, server } from '../../../tests/setup';
import { contents, demoId, lessons, vocabulary } from '../../mocks/data';
import { api } from '../../shared/api/platform';
import type { Schema } from '../../shared/api/client';
import { LessonPage } from './LessonPage';
import { LearningProvider } from '../learning-setup/LearningProvider';

const lessonId = demoId(201);

function payload(): Schema<'LessonLearning'> {
  return structuredClone({
    lesson: lessons[0],
    vocabulary: vocabulary.filter((word) => word.lessonId === lessonId),
    contents: contents.filter((item) => item.lessonId === lessonId),
    exerciseId: demoId(501),
  });
}

function serveLesson(data: Schema<'LessonLearning'>) {
  server.use(http.get('*/api/v1/lessons/:id', () => HttpResponse.json(data)));
}

function renderLesson() {
  return render(
    <MemoryRouter initialEntries={[`/lessons/${lessonId}`]}>
      <LearningProvider>
        <Routes>
          <Route path="/lessons/:lessonId" element={<LessonPage />} />
        </Routes>
      </LearningProvider>
    </MemoryRouter>,
  );
}

it.each([
  [403, 'Bạn chưa có quyền truy cập.'],
  [404, 'Nội dung không còn khả dụng.'],
])('does not expose lesson content when the owner API returns %s', async (status, title) => {
  server.use(
    http.get('*/api/v1/lessons/:id', () =>
      HttpResponse.json(
        { code: 'CONTENT_UNAVAILABLE', message: 'Owner rejected this lesson', errors: [] },
        { status },
      ),
    ),
  );
  renderLesson();
  await screen.findByRole('heading', { name: title });
  expect(screen.queryByRole('heading', { name: lessons[0].title })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Lưu từ' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Đến bài tập cuối bài/ })).not.toBeInTheDocument();
});

it('hides empty sections and their links without creating a completion just by viewing', async () => {
  serveLesson({ ...payload(), vocabulary: [], contents: [] });
  const { container } = renderLesson();
  await screen.findByRole('heading', { name: lessons[0].title });
  expect(container.querySelectorAll('.lesson-body section')).toHaveLength(1);
  expect(container.querySelectorAll('.lesson-outline a')).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Bài tập cuối bài' })).toHaveAttribute(
    'href',
    '#exercise',
  );
  expect(screen.getByRole('link', { name: /Đến bài tập cuối bài/ })).toHaveAttribute(
    'href',
    `/assessments/${demoId(501)}`,
  );
  expect(Object.keys(demoStore.attempts)).toHaveLength(0);
  expect(Object.keys(demoStore.results)).toHaveLength(0);
  expect(demoStore.completed[demoId(900)] || []).toHaveLength(0);
});

it('shows only populated lesson sections in the outline and body', async () => {
  const data = payload();
  data.contents = data.contents.map((item) =>
    item.type === 'LISTENING' ? item : { ...item, text: '  ', resourceUrl: null },
  );
  serveLesson({ ...data, exerciseId: '' });
  const { container } = renderLesson();
  await screen.findByRole('heading', { name: 'Nghe' });
  expect(screen.getByRole('heading', { name: 'Từ vựng' })).toBeVisible();
  expect(
    Array.from(container.querySelectorAll('.lesson-body section'), (section) => section.id),
  ).toEqual(['vocabulary', 'listening']);
  expect(
    Array.from(container.querySelectorAll('.lesson-outline a'), (link) =>
      link.getAttribute('href'),
    ),
  ).toEqual(['#vocabulary', '#listening']);
  expect(screen.queryByRole('link', { name: /Đến bài tập cuối bài/ })).not.toBeInTheDocument();
});

it('keeps a Content outage visible and retries only when the learner requests it', async () => {
  let calls = 0;
  server.use(
    http.get('*/api/v1/lessons/:id', () => {
      calls += 1;
      return calls === 1
        ? HttpResponse.json(
            {
              code: 'DEPENDENCY_UNAVAILABLE',
              message: 'Content is temporarily unavailable',
              traceId: 'lesson-outage-test',
              errors: [],
            },
            { status: 503 },
          )
        : HttpResponse.json(payload());
    }),
  );
  const user = userEvent.setup();
  renderLesson();
  await screen.findByRole('heading', { name: 'Dịch vụ đang tạm gián đoạn.' });
  expect(screen.queryByText(/Mã tra cứu:/)).not.toBeInTheDocument();
  expect(calls).toBe(1);
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  await screen.findByRole('heading', { name: lessons[0].title, level: 1 });
  expect(calls).toBe(2);
});

it('does not render an audio source for an unavailable Listening item', async () => {
  const data = payload();
  data.contents = data.contents.filter((item) => item.type === 'LISTENING');
  data.contents[0].resourceUrl = 'https://media.example.invalid/private-audio.mp3';
  data.contents[0].availability = 'UNAVAILABLE';
  serveLesson(data);
  const { container } = renderLesson();
  await screen.findByText('Tạm thời chưa mở được nội dung này.');
  expect(container.querySelector('audio')).toBeNull();
});

it('shows an explicit resource error when an available audio cannot play', async () => {
  const data = payload();
  data.contents = data.contents.filter((item) => item.type === 'LISTENING');
  data.contents[0].resourceUrl = 'https://media.example.invalid/audio.mp3';
  data.contents[0].availability = 'AVAILABLE';
  serveLesson(data);
  const { container } = renderLesson();
  await screen.findByRole('heading', { name: 'Ordering dinner' });
  const audio = container.querySelector('audio');
  expect(audio).not.toBeNull();
  fireEvent.error(audio!);
  expect(screen.getByText('Không phát được bài nghe. Vui lòng thử lại sau.')).toBeVisible();
  expect(container.querySelector('audio')).toBeNull();
});

it('explains how to restore sound once playback starts, since a muted site raises no error', async () => {
  const data = payload();
  data.contents = data.contents.filter((item) => item.type === 'LISTENING');
  data.contents[0].resourceUrl = 'https://media.example.invalid/audio.mp3';
  data.contents[0].availability = 'AVAILABLE';
  serveLesson(data);
  const { container } = renderLesson();
  await screen.findByRole('heading', { name: 'Ordering dinner' });
  const audio = container.querySelector('audio');
  expect(audio).not.toBeNull();
  expect(screen.queryByText(/Không nghe thấy tiếng/)).not.toBeInTheDocument();
  fireEvent.play(audio!);
  expect(screen.getByText(/Không nghe thấy tiếng\?.*quyền Âm thanh/)).toBeVisible();
  expect(container.querySelector('audio')).toBe(audio);
  fireEvent.error(audio!);
  expect(screen.getByText('Không phát được bài nghe. Vui lòng thử lại sau.')).toBeVisible();
  expect(screen.queryByText(/Không nghe thấy tiếng/)).not.toBeInTheDocument();
});

it('does not pretend a word was saved when the Content write fails', async () => {
  let writes = 0;
  server.use(
    http.put('*/api/v1/me/vocabulary/:id', () => {
      writes += 1;
      return HttpResponse.json(
        { code: 'DEPENDENCY_UNAVAILABLE', message: 'Save word failed', errors: [] },
        { status: 503 },
      );
    }),
  );
  const user = userEvent.setup();
  renderLesson();
  const save = await screen.findByRole('button', { name: 'Lưu từ' });
  await waitFor(() => expect(save).toBeEnabled());
  await user.click(save);
  await screen.findByText('Vui lòng thử lại sau ít phút.');
  expect(screen.queryByRole('button', { name: 'Bỏ lưu từ' })).not.toBeInTheDocument();
  expect(demoStore.saved[demoId(900)] || []).toHaveLength(0);
  expect(writes).toBe(1);
});

it('keeps the saved relation visible when Remove fails', async () => {
  await api.saveWord(vocabulary[0].vocabularyId);
  server.use(
    http.delete('*/api/v1/me/vocabulary/:id', () =>
      HttpResponse.json(
        { code: 'DEPENDENCY_UNAVAILABLE', message: 'Remove word failed', errors: [] },
        { status: 503 },
      ),
    ),
  );
  const user = userEvent.setup();
  renderLesson();
  const remove = await screen.findByRole('button', { name: 'Bỏ lưu từ' });
  await waitFor(() => expect(remove).toBeEnabled());
  await user.click(remove);
  await screen.findByText('Vui lòng thử lại sau ít phút.');
  expect(screen.getByRole('button', { name: 'Bỏ lưu từ' })).toBeEnabled();
  expect(demoStore.saved[demoId(900)]).toHaveLength(1);
});

it('blocks lessons from unselected courses and omits Chưa nhớ / Đã nhớ controls inside lessons', async () => {
  demoStore.setups[demoId(900)] = {
    courseId: demoId(2),
    updatedAt: new Date().toISOString(),
  };
  const blocked = renderLesson();
  await screen.findByRole('heading', { name: 'Bạn chưa tham gia khóa học này.' });
  expect(screen.getByRole('link', { name: /Xem khóa học/ })).toHaveAttribute(
    'href',
    `/courses/${demoId(1)}`,
  );
  expect(screen.queryByRole('heading', { name: lessons[0].title })).not.toBeInTheDocument();
  blocked.unmount();

  demoStore.setups[demoId(900)] = {
    courseId: demoId(1),
    updatedAt: new Date().toISOString(),
  };
  renderLesson();
  await screen.findByRole('heading', { name: lessons[0].title, level: 1 });
  expect(screen.getByRole('button', { name: 'Lưu từ' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Chưa nhớ|Đã nhớ/ })).not.toBeInTheDocument();
});

it('renders an audio element for an available uploaded Listening item', async () => {
  const uploadedUrl = '/api/v1/media/audio/11111111-1111-4111-8111-111111111111';
  const data = payload();
  data.contents = data.contents.filter((item) => item.type === 'LISTENING');
  data.contents[0].resourceUrl = uploadedUrl;
  data.contents[0].availability = 'AVAILABLE';
  serveLesson(data);
  const { container } = renderLesson();
  await screen.findByRole('heading', { name: 'Ordering dinner' });
  const audio = container.querySelector('audio');
  expect(audio).not.toBeNull();
  expect(audio).toHaveAttribute('src', uploadedUrl);
});

it('recognizes a word saved from another lesson and unsaves every copy of it', async () => {
  const { word, meaning, phonetic, example } = vocabulary[0];
  demoStore.saved[demoId(900)] = [1998, 1999].map((id) => ({
    vocabularyId: demoId(id),
    addedAt: new Date().toISOString(),
    availability: 'AVAILABLE',
    content: { word, meaning, phonetic, example },
  }));
  const user = userEvent.setup();
  renderLesson();
  const remove = await screen.findByRole('button', { name: 'Bỏ lưu từ' });
  await waitFor(() => expect(remove).toBeEnabled());
  await user.click(remove);
  await screen.findByRole('button', { name: 'Lưu từ' });
  expect(demoStore.saved[demoId(900)]).toEqual([]);
});
