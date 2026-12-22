import {
  test,
  expect,
  api,
  all,
  unique,
  courseId,
  levelId,
  otherCourseId,
  otherLevelId,
  adminPassword,
  login,
  register,
  createLesson,
  fixturePath,
  screenReceipt,
  finishAttempt,
} from './support';
import type { Schema } from '../../src/shared/api/client';

test('LIVE Admin: User block/unblock, Content create/edit/publish, Assessment fractional edit and atomic XLSX/DOCX import', async ({
  page,
  admin,
}, info) => {
  const suffix = unique();
  const fixture = await createLesson(admin, `Final admin ${suffix}`);
  const account = await register(page, `Target ${suffix}`);
  await login(page, 'admin@example.com', adminPassword());
  await expect(page.getByRole('heading', { name: 'Tổng quan quản trị' })).toBeVisible();
  await page.goto('/admin/users');
  await page.getByLabel('Tìm người dùng').fill(account.email);
  await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  await page.getByRole('button', { name: `Xem / sửa Target ${suffix}`, exact: true }).click();
  await page.getByRole('combobox', { name: 'Trạng thái tài khoản', exact: true }).selectOption('BLOCKED');
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.getByText('Đã lưu thay đổi trên máy chủ.')).toBeVisible();
  expect(
    (await api<Schema<'Profile'>>(admin, 'GET', `/admin/users/${account.profile.userId}`)).status,
  ).toBe('BLOCKED');
  await page.getByRole('button', { name: `Xem / sửa Target ${suffix}`, exact: true }).click();
  await page.getByRole('combobox', { name: 'Trạng thái tài khoản', exact: true }).selectOption('ACTIVE');
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.getByText('Đã lưu thay đổi trên máy chủ.')).toBeVisible();
  expect(
    (await api<Schema<'Profile'>>(admin, 'GET', `/admin/users/${account.profile.userId}`)).status,
  ).toBe('ACTIVE');

  await page.goto('/admin/courses');
  await page.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  await page.getByLabel('Tên khóa học', { exact: true }).fill(`Final course ${suffix}`);
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await page.getByRole('button', { name: `Xem / sửa Final course ${suffix}`, exact: true }).click();
  await page.getByLabel('Xuất bản', { exact: true }).check();
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.getByText('Đã lưu thay đổi trên máy chủ.')).toBeVisible();
  const created = (await all<Schema<'Course'>>(admin, '/admin/courses')).find(
    (row) => row.name === `Final course ${suffix}`,
  );
  expect(created?.published).toBe(true);
  await page.goto('/admin/lessons');
  await page
    .getByRole('combobox', { name: 'Lọc theo module', exact: true })
    .selectOption(fixture.module.moduleId);
  await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  await page
    .getByRole('button', { name: `Xem / sửa ${fixture.lesson.title}`, exact: true })
    .click();
  await page.getByRole('textbox', { name: 'Nội dung bài học', exact: true }).fill(`Updated live content ${suffix}`);
  await expect(page.getByRole('textbox', { name: 'Nội dung bài học', exact: true }))
    .toHaveValue(`Updated live content ${suffix}`);
  const lessonSaved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH'
      && new URL(response.url()).pathname === `/api/v1/admin/lessons/${fixture.lesson.lessonId}`,
  );
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  const lessonResponse = await lessonSaved;
  expect(lessonResponse.status()).toBe(200);
  expect(lessonResponse.request().postDataJSON()).toMatchObject({
    content: `Updated live content ${suffix}`,
  });
  expect(await lessonResponse.json()).toMatchObject({
    lessonId: fixture.lesson.lessonId,
    content: `Updated live content ${suffix}`,
  });
  await expect(page.getByText('Đã lưu thay đổi trên máy chủ.')).toBeVisible();
  expect(
    (await api<Schema<'Lesson'>>(admin, 'GET', `/admin/lessons/${fixture.lesson.lessonId}`))
      .content,
  ).toBe(`Updated live content ${suffix}`);

  await page.goto('/admin/assessments');
  await page
    .getByRole('button', { name: `Xem / sửa ${fixture.assessment.title}`, exact: true })
    .click();
  await page
    .getByRole('button', { name: `Sửa câu hỏi ${fixture.question.content}`, exact: true })
    .click();
  await page.getByLabel('Điểm', { exact: true }).fill('0.001');
  await page.getByRole('textbox', { name: 'Nội dung câu hỏi', exact: true }).fill(`Fractional edit ${suffix}`);
  await page.getByRole('combobox', { name: 'Đáp án đúng', exact: true }).selectOption('false');
  const questionSaved = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      r.url().endsWith(`/questions/${fixture.question.questionId}`),
  );
  await page.getByRole('button', { name: 'Lưu câu hỏi', exact: true }).focus();
  await page.keyboard.press('Enter');
  expect((await questionSaved).status()).toBe(200);
  const detail = await api<Schema<'AssessmentDetail'>>(
    admin,
    'GET',
    `/admin/assessments/${fixture.assessment.assessmentId}`,
  );
  expect(detail.questions[0]).toMatchObject({
    questionId: fixture.question.questionId,
    points: 0.001,
    correctAnswer: false,
    content: `Fractional edit ${suffix}`,
  });
  await page.reload();
  await page
    .getByRole('button', { name: `Xem / sửa ${fixture.assessment.title}`, exact: true })
    .click();
  await page
    .getByRole('button', { name: `Sửa câu hỏi Fractional edit ${suffix}`, exact: true })
    .click();
  await expect(page.getByLabel('Điểm', { exact: true })).toHaveValue('0.001');
  await screenReceipt(page, info, 'admin-fractional');

  await page.goto('/admin/import');
  await page
    .getByRole('combobox', { name: 'Khóa học', exact: true })
    .selectOption(fixture.lesson.courseId);
  await page
    .getByRole('combobox', { name: 'Bài học đích', exact: true })
    .selectOption(fixture.lesson.lessonId);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải mẫu .xlsx', exact: true }).click();
  expect((await downloading).suggestedFilename()).toBe('VocabularyTemplate.xlsx');
  await page
    .getByLabel('File .xlsx', { exact: true })
    .setInputFiles(fixturePath('vocabulary-valid.xlsx'));
  await page.getByRole('button', { name: 'Import file', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Import thành công', exact: true })).toBeVisible();
  const words = await all<Schema<'Vocabulary'>>(
    admin,
    `/admin/vocabulary?lessonId=${fixture.lesson.lessonId}`,
  );
  expect(words).toHaveLength(2);
  await page.getByRole('button', { name: 'Import file', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'File đã bị từ chối', exact: true }),
  ).toBeVisible();
  expect(
    (
      await all<Schema<'Vocabulary'>>(
        admin,
        `/admin/vocabulary?lessonId=${fixture.lesson.lessonId}`,
      )
    )
      .map((word) => word.vocabularyId)
      .sort(),
  ).toEqual(words.map((word) => word.vocabularyId).sort());
  await page.getByRole('button', { name: 'Lesson Word', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Khóa học', exact: true })
    .selectOption(fixture.module.courseId);
  await page
    .getByRole('combobox', { name: 'Module đích', exact: true })
    .selectOption(fixture.module.moduleId);
  await page
    .getByLabel('File .docx', { exact: true })
    .setInputFiles(fixturePath('lesson-missing-title.docx'));
  await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'File đã bị từ chối', exact: true }),
  ).toBeVisible();
  expect(
    await all<Schema<'Lesson'>>(admin, `/admin/lessons?moduleId=${fixture.module.moduleId}`),
  ).toHaveLength(1);
  await page
    .getByLabel('File .docx', { exact: true })
    .setInputFiles(fixturePath('lesson-leading-empty.docx'));
  await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Import thành công', exact: true })).toBeVisible();
  expect(
    await all<Schema<'Lesson'>>(admin, `/admin/lessons?moduleId=${fixture.module.moduleId}`),
  ).toHaveLength(2);
  await screenReceipt(page, info, 'admin-import');
});

test('LIVE Statistics: actual metrics, Course/Level filter, global total and empty-denominator null', async ({
  page,
  admin,
}, info) => {
  const suffix = unique();
  const fixture = await createLesson(admin, `Final statistics ${suffix}`);
  const learner = await register(page, `Stats ${suffix}`);
  await login(page, learner.email);
  await api(page.request, 'PUT', '/me/learning-setup', { courseId, levelId });
  const result = await finishAttempt(
    page.request,
    fixture.assessment.assessmentId,
    fixture.question.questionId,
  );
  await expect
    .poll(
      async () =>
        (await all<Schema<'HistoryEntry'>>(page.request, '/me/history')).some(
          (row) => row.resultId === result.resultId,
        ),
      { timeout: 45000 },
    )
    .toBe(true);
  await api(page.request, 'POST', '/auth/logout', undefined, 204);
  const empty = await api<Schema<'Course'>>(
    admin,
    'POST',
    '/admin/courses',
    { name: `Final empty ${suffix}` },
    201,
  );
  const global = await api<Schema<'Statistics'>>(admin, 'GET', '/admin/statistics');
  await login(page, 'admin@example.com', adminPassword());
  await page.goto('/admin/statistics');
  await expect(page.getByRole('heading', { name: 'Thống kê', exact: true })).toBeVisible();
  const course = page.getByRole('combobox', { name: 'Khóa học', exact: true });
  const level = page.getByRole('combobox', { name: 'Trình độ', exact: true });
  expect(await level.isDisabled()).toBe(true);
  await course.selectOption(courseId);
  await level.selectOption(levelId);
  const filteredResponse = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return (
      url.pathname === '/api/v1/admin/statistics' &&
      url.searchParams.get('courseId') === courseId &&
      url.searchParams.get('levelId') === levelId
    );
  });
  await page.getByRole('button', { name: 'Áp dụng bộ lọc', exact: true }).focus();
  await page.keyboard.press('Enter');
  const response = await filteredResponse;
  expect(response.status()).toBe(200);
  const filtered = (await response.json()) as Schema<'Statistics'>;
  expect(filtered.totalLearners).toBe(global.totalLearners);
  expect(filtered.courses.length).toBeGreaterThan(0);
  for (const row of filtered.courses) {
    expect(row.courseId).toBe(courseId);
    expect(row.levelId).toBe(levelId);
  }
  const row = filtered.courses[0];
  expect(row.currentLearnerCount).toBeGreaterThan(0);
  expect(row.attemptCounts.EXERCISE).toBeGreaterThan(0);
  await expect(
    page.getByText(`Người học hiện tại: ${row.currentLearnerCount}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`Lượt hoàn thành bài học lần đầu: ${row.completedLessonCount}`, { exact: true }),
  ).toBeVisible();
  const percent = (value: number | null) => (value === null ? 'Chưa đủ dữ liệu' : `${value}%`);
  await expect(
    page.getByText(`Tiến độ trung bình: ${percent(row.averageProgressPercent)}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`Điểm Quiz/Test trung bình: ${percent(row.averageQuizTestScorePercent)}`, {
      exact: true,
    }),
  ).toBeVisible();
  await screenReceipt(page, info, 'statistics-live-filtered');
  await course.selectOption(otherCourseId);
  await expect(level).toHaveValue('');
  await level.selectOption(otherLevelId);
  await course.selectOption(empty.courseId);
  await expect(level).toHaveValue('');
  const emptyResponse = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return (
      url.pathname === '/api/v1/admin/statistics' &&
      url.searchParams.get('courseId') === empty.courseId &&
      !url.searchParams.has('levelId')
    );
  });
  await page.getByRole('button', { name: 'Áp dụng bộ lọc', exact: true }).click();
  const emptyHttp = await emptyResponse;
  expect(emptyHttp.status()).toBe(200);
  const emptyStats = (await emptyHttp.json()) as Schema<'Statistics'>;
  expect(emptyStats.totalLearners).toBe(global.totalLearners);
  expect(emptyStats.courses).toEqual([
    {
      courseId: empty.courseId,
      levelId: null,
      currentLearnerCount: 0,
      averageProgressPercent: null,
      completedLessonCount: 0,
      attemptCounts: { EXERCISE: 0, QUIZ: 0, TEST: 0 },
      averageQuizTestScorePercent: null,
    },
  ]);
  await expect(page.getByText('Người học hiện tại: 0', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Tiến độ trung bình: Chưa đủ dữ liệu', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Điểm Quiz/Test trung bình: Chưa đủ dữ liệu', { exact: true }),
  ).toBeVisible();
  await screenReceipt(page, info, 'statistics-live-null');
});
