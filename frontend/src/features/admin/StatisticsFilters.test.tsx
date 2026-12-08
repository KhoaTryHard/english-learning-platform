import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { demoStore, server } from '../../../tests/setup';
import { courses, demoId, levels } from '../../mocks/data';
import { StatisticsPage } from './StatisticsPage';

it('loads Course Levels, filters at the owner API and clears Level on Course change', async () => {
  demoStore.currentUserId = demoId(901);
  const queries: URLSearchParams[] = [];
  const levelCourses: string[] = [];
  server.use(
    http.get('*/api/v1/courses/:id/levels', ({ params }) => {
      levelCourses.push(String(params.id));
      const items = levels.filter((level) => level.courseId === params.id);
      return HttpResponse.json({
        items,
        page: 0,
        size: 100,
        totalPages: 1,
        totalElements: items.length,
      });
    }),
    http.get('*/api/v1/admin/statistics', ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        totalLearners: 7,
        courses: [],
        generatedAt: '2026-11-09T12:00:00Z',
        syncState: 'EVENTUAL',
      });
    }),
  );
  const user = userEvent.setup();
  render(<StatisticsPage />);
  await screen.findByText('Chưa có thống kê phù hợp.');
  const level = screen.getByRole('combobox', { name: 'Trình độ (tùy chọn)' });
  expect(level).toBeDisabled();
  expect(levelCourses).toEqual([]);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Khóa học' }), courses[0].courseId);
  await within(level).findByRole('option', { name: 'B1' });
  await user.selectOptions(level, demoId(11));
  await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));
  await waitFor(() => expect(queries.at(-1)?.get('levelId')).toBe(demoId(11)));
  expect(queries.at(-1)?.get('courseId')).toBe(courses[0].courseId);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Khóa học' }), courses[1].courseId);
  expect(level).toHaveValue('');
  await within(level).findByRole('option', { name: 'A1' });
  expect(within(level).queryByRole('option', { name: 'B1' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));
  await waitFor(() => expect(queries.at(-1)?.get('courseId')).toBe(courses[1].courseId));
  expect(queries.at(-1)?.has('levelId')).toBe(false);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Khóa học' }), '');
  expect(level).toHaveValue('');
  await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));
  await waitFor(() => expect(queries.at(-1)?.has('courseId')).toBe(false));
  expect(queries.at(-1)?.has('levelId')).toBe(false);
  expect(levelCourses).toEqual([courses[0].courseId, courses[1].courseId]);
  expect(screen.getByText('7')).toBeInTheDocument();
});

it('shows Level failures with retry and permits whole-course statistics when no Levels exist', async () => {
  demoStore.currentUserId = demoId(901);
  let calls = 0;
  server.use(
    http.get('*/api/v1/courses/:id/levels', () => {
      if (++calls === 1)
        return HttpResponse.json({ message: 'Không tải được trình độ' }, { status: 503 });
      return HttpResponse.json({ items: [], page: 0, size: 100, totalPages: 0, totalElements: 0 });
    }),
  );
  const user = userEvent.setup();
  render(<StatisticsPage />);
  await screen.findByRole('option', { name: courses[0].name });
  await user.selectOptions(screen.getByRole('combobox', { name: 'Khóa học' }), courses[0].courseId);
  await screen.findByText('Không tải được trình độ');
  expect(screen.getByRole('combobox', { name: 'Trình độ (tùy chọn)' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  await screen.findByText('Khóa học chưa có trình độ khả dụng. Bạn vẫn có thể xem toàn khóa.');
  expect(screen.getByRole('button', { name: 'Áp dụng bộ lọc' })).toBeEnabled();
});
