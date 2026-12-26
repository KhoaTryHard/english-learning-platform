import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '../../../tests/setup';
import { assessments, courses, demoId } from '../../mocks/data';
import { api } from '../../shared/api/platform';
import { LearningProvider } from '../learning-setup/LearningProvider';
import { OpenAttemptsProvider } from './ResumeAttemptPrompt';
import { AssessmentsPage } from './AssessmentPage';

function show() {
  render(
    <MemoryRouter initialEntries={['/assessments']}>
      <LearningProvider>
        <OpenAttemptsProvider>
          <AssessmentsPage />
        </OpenAttemptsProvider>
      </LearningProvider>
    </MemoryRouter>,
  );
}

it('groups enrolled courses, combines filters and keeps a way out of empty results', async () => {
  await api.updateSetup({ courseId: demoId(2), levelId: demoId(21) });
  const user = userEvent.setup();
  show();
  const first = await screen.findByRole('region', { name: courses[0].name });
  const second = screen.getByRole('region', { name: courses[1].name });
  expect(screen.queryByText(courses[2].name)).not.toBeInTheDocument();
  expect(within(first).getAllByRole('article')).toHaveLength(3);
  await user.click(within(second).getByRole('button', { name: 'Xem tất cả 4 bài' }));
  expect(screen.getAllByRole('article')).toHaveLength(4);
  expect(screen.queryByRole('region', { name: courses[0].name })).not.toBeInTheDocument();
  const picker = screen.getByRole('combobox', { name: 'Lọc theo khóa học' });
  expect(picker).toHaveValue(demoId(2));
  await user.click(screen.getByRole('button', { name: 'Quiz (1)' }));
  expect(screen.getByRole('link', { name: 'Xem bài' })).toHaveAttribute(
    'href',
    `/assessments/${demoId(512)}?courseId=${demoId(2)}&type=QUIZ`,
  );
  await user.selectOptions(picker, '');
  expect(screen.getAllByRole('article')).toHaveLength(2);
  await user.selectOptions(picker, demoId(2));
  await user.click(screen.getByRole('button', { name: 'Test (0)' }));
  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
  expect(picker).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Tất cả (8)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('sorts TOEIC lessons numerically before quizzes and tests, regardless of response order', async () => {
  const items = [
    assessments.find((item) => item.type === 'TEST')!,
    { ...assessments[0], title: 'RD 1.13 - Branch closure - Exercise' },
    assessments.find((item) => item.type === 'QUIZ')!,
    { ...assessments[1], title: 'RD 1.02 - Office supplies - Exercise' },
  ];
  server.use(
    http.get('*/api/v1/assessments', () =>
      HttpResponse.json({ items, page: 0, size: 100, totalPages: 1, totalElements: items.length }),
    ),
  );
  show();
  const headings = await screen.findAllByRole('heading', { level: 3 });
  expect(headings.map((heading) => heading.textContent)).toEqual([
    'Bài 2 · Office supplies',
    'Bài 13 · Branch closure',
    items[2].title,
    items[0].title,
  ]);
});
