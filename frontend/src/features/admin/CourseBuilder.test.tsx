import { ToastProvider } from '../../shared/ui/Primitives';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { demoStore, server } from '../../../tests/setup';
import { courses, demoId, lessons, modules } from '../../mocks/data';
import { CourseDetailPage, LessonDetailPage, ModuleDetailPage } from './CourseBuilder';

beforeEach(() => {
  demoStore.currentUserId = demoId(901);
});

it('CourseDetailPage renders breadcrumb and adds a module without selecting a parent course', async () => {
  const user = userEvent.setup();
  let createdBody: unknown;
  server.use(
    http.post('*/api/v1/admin/modules', async ({ request }) => {
      createdBody = await request.json();
      return HttpResponse.json(
        {
          moduleId: demoId(991),
          ...(createdBody as object),
          published: false,
        },
        { status: 201 },
      );
    }),
  );
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/admin/courses/${courses[0].courseId}`]}>
        <Routes>
          <Route path="/admin/courses/:courseId" element={<CourseDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

  const nav = await screen.findByRole('navigation', { name: 'Breadcrumb' });
  expect(within(nav).getByRole('link', { name: 'Khóa học' })).toHaveAttribute(
    'href',
    '/admin/courses',
  );
  expect(within(nav).getByText(courses[0].name)).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Thêm chủ đề' }));
  const editor = await screen.findByRole('region', { name: 'Chỉnh sửa nội dung' });
  expect(within(editor).queryByLabelText('Khóa học')).not.toBeInTheDocument();
  await user.type(within(editor).getByLabelText('Tiêu đề'), 'Module mới từ Builder');
  await user.click(within(editor).getByRole('button', { name: 'Lưu thay đổi' }));
  await screen.findByText('Đã lưu bản nháp chủ đề.');
  expect(createdBody).toMatchObject({
    courseId: courses[0].courseId,
    title: 'Module mới từ Builder',
  });
});

it('ModuleDetailPage shows breadcrumb and pre-binds Bài học (Word) import to the module', async () => {
  const user = userEvent.setup();
  const mod = modules[0];
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/admin/courses/${mod.courseId}/modules/${mod.moduleId}`]}>
        <Routes>
          <Route path="/admin/courses/:courseId/modules/:moduleId" element={<ModuleDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

  const nav = await screen.findByRole('navigation', { name: 'Breadcrumb' });
  expect(within(nav).getByText(mod.title)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Làm mới' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sửa chủ đề' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Thêm bài học' })).toBeEnabled();

  await user.click(screen.getByRole('button', { name: 'Nhập từ Word (.docx)' }));
  await screen.findByRole('heading', { name: 'Nhập bài học' });
  expect(screen.queryByRole('combobox', { name: 'Chủ đề đích' })).not.toBeInTheDocument();
  expect(screen.getByText(/Chủ đề đích:/)).toHaveTextContent(mod.title);
});

it('LessonDetailPage renders 6 tabs and creates Grammar content bound to the lesson', async () => {
  const user = userEvent.setup();
  const lesson = lessons[0];
  const mod = modules.find((m) => m.moduleId === lesson.moduleId)!;
  let createdBody: unknown;
  server.use(
    http.post('*/api/v1/admin/learning-contents', async ({ request }) => {
      createdBody = await request.json();
      return HttpResponse.json(
        {
          contentId: demoId(992),
          ...(createdBody as object),
          published: false,
          availability: 'AVAILABLE',
        },
        { status: 201 },
      );
    }),
  );

  render(
    <ToastProvider>
      <MemoryRouter
        initialEntries={[
          `/admin/courses/${mod.courseId}/modules/${mod.moduleId}/lessons/${lesson.lessonId}`,
        ]}
      >
        <Routes>
          <Route
            path="/admin/courses/:courseId/modules/:moduleId/lessons/:lessonId"
            element={<LessonDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

  const tablist = await screen.findByRole('tablist', { name: 'Thành phần bài học' });
  expect(within(tablist).getByRole('tab', { name: 'Thông tin bài' })).toBeInTheDocument();
  expect(within(tablist).getByRole('tab', { name: /Từ vựng/ })).toBeInTheDocument();
  expect(within(tablist).getByRole('tab', { name: /Ngữ pháp/ })).toBeInTheDocument();
  expect(within(tablist).getByRole('tab', { name: /Bài tập cuối bài/ })).toBeInTheDocument();

  expect(within(tablist).getAllByRole('tab')).toHaveLength(6);
  await user.click(within(tablist).getByRole('tab', { name: /Bài nghe/ }));
  await user.click(await screen.findByRole('button', { name: /Thêm bài nghe/ }));
  expect(await screen.findByLabelText(/Tải tệp âm thanh/)).toHaveAttribute(
    'accept',
    expect.stringContaining('.mp3'),
  );
  await user.click(within(tablist).getByRole('tab', { name: /Ngữ pháp/ }));
  await user.click(await screen.findByRole('button', { name: 'Thêm ngữ pháp' }));
  const editor = await screen.findByRole('region', { name: 'Chỉnh sửa nội dung' });
  expect(within(editor).queryByLabelText('Bài học')).not.toBeInTheDocument();
  await user.type(within(editor).getByLabelText('Tiêu đề'), 'Ngữ pháp trong bài');
  await user.type(within(editor).getByLabelText('Nội dung học liệu'), 'Cấu trúc cơ bản');
  await user.click(within(editor).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(screen.getByText(/Đã lưu bản nháp/)).toBeInTheDocument());
  expect(createdBody).toEqual({
    lessonId: lesson.lessonId,
    type: 'GRAMMAR',
    title: 'Ngữ pháp trong bài',
    text: 'Cấu trúc cơ bản',
    resourceUrl: null,
  });
});
