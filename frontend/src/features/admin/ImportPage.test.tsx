import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoStore } from '../../../tests/setup';
import { courses, demoId, lessons, modules } from '../../mocks/data';
import { ImportPage } from './ImportPage';
import { ApiFailure } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';
import { previewLessons, uploadImport } from './api';

// UI outcomes are isolated from jsdom's File serialization. Real multipart/CSRF and
// original OOXML files are exercised through Chromium against the local LIVE stack.
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  previewLessons: vi.fn(),
  uploadImport: vi.fn(),
}));
const upload = vi.mocked(uploadImport);
beforeEach(() => {
  demoStore.currentUserId = demoId(901);
  upload.mockReset();
});
const rejected: Schema<'ImportOutcome'> = {
  status: 'REJECTED',
  totalItems: 2,
  validCount: 1,
  invalidCount: 1,
  createdCount: 0,
  createdIds: [],
  errors: [{ row: 3, paragraph: null, field: 'meaning', code: 'REQUIRED', message: 'Thiếu nghĩa' }],
};
const accepted: Schema<'ImportOutcome'> = {
  status: 'SUCCESS',
  totalItems: 1,
  validCount: 1,
  invalidCount: 0,
  createdCount: 1,
  createdIds: [demoId(990)],
  errors: [],
};
async function chooseFile(
  user: ReturnType<typeof userEvent.setup>,
  kind: 'vocabulary' | 'lessons' = 'vocabulary',
) {
  if (kind === 'lessons') await user.click(screen.getByRole('button', { name: 'Lesson Word' }));
  const label = kind === 'lessons' ? 'Module đích' : 'Bài học đích';
  const courseSelect = await screen.findByLabelText('Khóa học');
  await user.selectOptions(
    courseSelect,
    kind === 'lessons' ? modules[0].courseId : lessons[0].courseId,
  );
  await waitFor(() => expect(screen.getByLabelText(label)).toBeEnabled());
  await user.selectOptions(
    screen.getByLabelText(label),
    kind === 'lessons' ? modules[0].moduleId : lessons[0].lessonId,
  );
  const ext = kind === 'lessons' ? 'docx' : 'xlsx';
  const file = new File(['UI fixture only'], `fixture.${ext}`);
  await user.upload(screen.getByLabelText(`File .${ext}`), file);
  // jsdom's native validation does not recognize its uploaded FileList.
  // Browser tests retain required validation and submit actual file bytes.
  (screen.getByLabelText(`File .${ext}`) as HTMLInputElement).form!.noValidate = true;
  return file;
}
it('passes the selected vocabulary file/target and presents atomic 422 row errors', async () => {
  upload.mockRejectedValue(
    new ApiFailure(422, 'IMPORT_REJECTED', 'File có lỗi', [], 'test', rejected),
  );
  const user = userEvent.setup();
  render(<ImportPage />);
  const file = await chooseFile(user);
  await user.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByRole('heading', { name: 'File đã bị từ chối' });
  expect(upload).toHaveBeenCalledWith('vocabulary', file, lessons[0].lessonId, '1');
  expect(screen.getByText('Dòng 3')).toBeVisible();
  expect(screen.getByText('Thiếu nghĩa')).toBeVisible();
  expect(
    screen.getByText('Chưa tạo bản ghi nào. Kiểm tra các mục bên dưới trước khi thử lại.'),
  ).toBeVisible();
  expect(screen.queryByText('Import thành công')).not.toBeInTheDocument();
});
it('passes Lesson module/order and prevents switching or duplicate upload while pending', async () => {
  let complete!: (value: Schema<'ImportOutcome'>) => void;
  upload.mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const user = userEvent.setup();
  render(<ImportPage />);
  const file = await chooseFile(user, 'lessons');
  expect(screen.queryByLabelText('Thứ tự bài học')).not.toBeInTheDocument();
  vi.mocked(previewLessons).mockResolvedValueOnce({
    lessons: [{ title: 'Greetings', content: 'Hi', orderNo: 4, grammar: true, reading: false }],
  });
  await user.click(screen.getByRole('button', { name: 'Xem trước' }));
  expect(upload).not.toHaveBeenCalled();
  await user.dblClick(await screen.findByRole('button', { name: 'Xác nhận import' }));
  expect(screen.getByRole('button', { name: 'Vocabulary Excel' })).toBeDisabled();
  expect(upload).toHaveBeenCalledTimes(1);
  expect(upload).toHaveBeenCalledWith('lessons', file, modules[0].moduleId, '4');
  complete(accepted);
  await screen.findByText('Import thành công');
});
it('does not claim rollback or automatically retry when the result is unknown', async () => {
  upload.mockRejectedValue(new ApiFailure(0, 'NETWORK_ERROR', 'Mất kết nối'));
  const user = userEvent.setup();
  render(<ImportPage />);
  await chooseFile(user);
  await user.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByText(/Chưa xác định được kết quả import/);
  expect(upload).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Import thành công')).not.toBeInTheDocument();
  expect(screen.queryByText(/Không tạo bản ghi nào/)).not.toBeInTheDocument();
});
it.each([409, 413, 415])('preserves file-level rejection details on HTTP %s', async (status) => {
  upload.mockRejectedValue(
    new ApiFailure(status, 'IMPORT_REJECTED', 'Không nhận file này', [], 'test', {
      ...rejected,
      totalItems: null,
      validCount: null,
      invalidCount: null,
      errors: [
        {
          row: null,
          paragraph: null,
          field: 'file',
          code: 'INVALID_FILE',
          message: 'Sai container hoặc duplicate',
        },
      ],
    }),
  );
  const user = userEvent.setup();
  render(<ImportPage />);
  await chooseFile(user);
  await user.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByText('File đã bị từ chối');
  expect(screen.getByText('Sai container hoặc duplicate')).toBeVisible();
  expect(
    within(screen.getByRole('status', { name: 'Kết quả import' })).getByText('Không đọc được'),
  ).toBeVisible();
});
it('flags a response violating rejection atomicity instead of claiming success', async () => {
  upload.mockResolvedValue({ ...rejected, createdCount: 1, createdIds: [demoId(777)] });
  const user = userEvent.setup();
  render(<ImportPage />);
  await chooseFile(user);
  await user.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByText('Kết quả cần kiểm tra lại');
  expect(screen.queryByText('Import thành công')).not.toBeInTheDocument();
});

it('requires selecting a course before enabling target lessons/modules and resets on change', async () => {
  const user = userEvent.setup();
  render(<ImportPage />);
  const courseSelect = await screen.findByLabelText('Khóa học');
  const lessonSelect = screen.getByLabelText('Bài học đích');

  const lessonInCourse1 = lessons.find((l) => l.courseId === courses[0].courseId)!;
  const lessonInCourse2 = lessons.find((l) => l.courseId === courses[1].courseId)!;

  expect(lessonSelect).toBeDisabled();
  expect(
    within(lessonSelect).getByRole('option', { name: 'Chọn khóa học trước' }),
  ).toBeInTheDocument();
  expect(
    within(lessonSelect).queryByRole('option', { name: lessonInCourse1.title }),
  ).not.toBeInTheDocument();

  await user.selectOptions(courseSelect, courses[1].courseId);
  expect(lessonSelect).toBeEnabled();
  await user.selectOptions(lessonSelect, lessonInCourse2.lessonId);
  expect(lessonSelect).toHaveValue(lessonInCourse2.lessonId);

  await user.selectOptions(courseSelect, courses[0].courseId);
  expect(lessonSelect).toHaveValue('');
  expect(
    within(lessonSelect).getByRole('option', { name: lessonInCourse1.title }),
  ).toBeInTheDocument();
  expect(
    within(lessonSelect).queryByRole('option', { name: lessonInCourse2.title }),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Lesson Word' }));
  const modCourseSelect = await screen.findByLabelText('Khóa học');
  const moduleSelect = screen.getByLabelText('Module đích');
  const modInCourse1 = modules.find((m) => m.courseId === courses[0].courseId)!;
  const modInCourse2 = modules.find((m) => m.courseId === courses[1].courseId)!;

  expect(moduleSelect).toBeDisabled();
  await user.selectOptions(modCourseSelect, courses[0].courseId);
  expect(moduleSelect).toBeEnabled();
  expect(
    within(moduleSelect).getByRole('option', { name: modInCourse1.title }),
  ).toBeInTheDocument();
  expect(
    within(moduleSelect).queryByRole('option', { name: modInCourse2.title }),
  ).not.toBeInTheDocument();
});
