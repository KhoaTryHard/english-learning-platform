import {
  test,
  expect,
  api,
  all,
  unique,
  password,
  courseId,
  levelId,
  otherCourseId,
  otherLevelId,
  createLesson,
  importWords,
  chooseSetup,
  login,
  register,
  screenReceipt,
  keyboardMenu,
} from './support';
import type { Schema } from '../../src/shared/api/client';

test('LIVE Learner: register/profile/setup/Lesson/Vocabulary/Exercise/Result/retake/History and account isolation', async ({
  page,
  admin,
}, info) => {
  const suffix = unique();
  const fixture = await createLesson(admin, `Final learner ${suffix}`);
  const words = await importWords(admin, fixture.lesson.lessonId);
  const firstWord = words[0];
  const email = `final-ui-${suffix}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Họ tên').fill(`Learner ${suffix}`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: /Tạo tài khoản/ }).click();
  await expect(page.getByText('Tài khoản đã được tạo. Bạn có thể đăng nhập ngay.')).toBeVisible();
  await login(page, email);
  await page.goto('/profile');
  await page.getByLabel('Họ tên').fill(`Updated ${suffix}`);
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã cập nhật hồ sơ.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Họ tên')).toHaveValue(`Updated ${suffix}`);
  await chooseSetup(page);
  await page.goto(`/lessons/${fixture.lesson.lessonId}`);
  await expect(
    page.getByRole('heading', { name: fixture.lesson.title, exact: true }),
  ).toBeVisible();
  // The Lesson word order comes from the real owner response, not an assumed fixture ordering.
  const lesson = await api<Schema<'LessonLearning'>>(
    page.request,
    'GET',
    `/lessons/${fixture.lesson.lessonId}`,
  );
  const visibleWord = lesson.vocabulary[0];
  await page.getByRole('button', { name: 'Lưu từ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ lưu từ', exact: true })).toBeVisible();
  await screenReceipt(page, info, 'learner-lesson');
  await page.goto('/vocabulary');
  await expect(page.getByRole('heading', { name: visibleWord.word, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Học', exact: true }).click();
  const stage = page.getByRole('region', { name: 'Học và ôn Flashcard' });
  await stage.getByRole('button', { name: 'Lật thẻ' }).focus();
  await page.keyboard.press('Enter');
  await expect(stage.getByText(visibleWord.meaning, { exact: true })).toBeVisible();
  await stage.getByRole('button', { name: 'Đã nhớ', exact: true }).click();
  await stage.getByRole('button', { name: 'Về danh sách từ' }).click();
  await expect(page.getByRole('button', { name: 'Đã nhớ (1)', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Đã nhớ (1)', exact: true })).toBeVisible();

  await page.goto(`/assessments/${fixture.assessment.assessmentId}`);
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Đúng', exact: true }).check();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
  await expect(page.getByText('0/1', { exact: true })).toBeVisible();
  const resultOne = page.url().split('/').at(-1)!;
  await expect
    .poll(
      async () =>
        (await api<Schema<'Progress'>>(page.request, 'GET', `/me/progress?courseId=${courseId}`))
          .completedLessons,
      { timeout: 45000 },
    )
    .toBe(1);
  await page.getByRole('link', { name: 'Làm lại', exact: true }).click();
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await page.getByRole('radio', { name: 'Sai', exact: true }).check();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
  await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  const resultTwo = page.url().split('/').at(-1)!;
  expect(resultTwo).not.toBe(resultOne);
  await expect
    .poll(
      async () =>
        (await all<Schema<'HistoryEntry'>>(page.request, '/me/history')).filter(
          (row) => row.assessmentId === fixture.assessment.assessmentId,
        ).length,
      { timeout: 45000 },
    )
    .toBe(2);
  expect(
    (await api<Schema<'Progress'>>(page.request, 'GET', `/me/progress?courseId=${courseId}`))
      .completedLessons,
  ).toBe(1);
  await chooseSetup(page, otherCourseId, otherLevelId);
  await page.goto('/history');
  const firstHistory = page
    .locator('tbody tr')
    .filter({ has: page.locator(`a[href="/results/${resultOne}"]`) });
  const levels = await all<Schema<'Level'>>(page.request, `/courses/${courseId}/levels`);
  const level = levels.find((entry) => entry.levelId === levelId)!;
  await expect(firstHistory.getByRole('cell').nth(2)).toHaveText(level.name);
  await expect(firstHistory).not.toContainText(levelId);
  await expect(page.locator(`a[href="/results/${resultTwo}"]`)).toBeVisible();
  await screenReceipt(page, info, 'learner-history');
  await page.goto(`/lessons/${fixture.lesson.lessonId}`);
  await expect(
    page.getByRole('heading', { name: fixture.lesson.title, exact: true }),
  ).toBeVisible();
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Bạn chưa có quyền quản trị.' })).toBeVisible();
  await api(page.request, 'GET', '/admin/users', undefined, 403);

  // Real logout/login in the same browser tab must never expose the previous account's Anki state.
  const b = await register(page, `Account B ${suffix}`);
  await api(page.request, 'POST', '/auth/logout', undefined, 204);
  await login(page, b.email);
  await chooseSetup(page);
  await api(page.request, 'PUT', `/me/vocabulary/${visibleWord.vocabularyId}`);
  await page.goto('/vocabulary');
  await expect(page.getByRole('button', { name: 'Đã nhớ (0)', exact: true })).toBeVisible();
  await api(page.request, 'POST', '/auth/logout', undefined, 204);
  await login(page, email);
  await page.goto('/vocabulary');
  await expect(page.getByRole('button', { name: 'Đã nhớ (1)', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ lưu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bạn chưa lưu từ nào.' })).toBeVisible();
  await keyboardMenu(page);
  await screenReceipt(page, info, 'learner-keyboard');
  expect(firstWord.vocabularyId).toBeTruthy();
});

for (const type of ['QUIZ', 'TEST'] as const) {
  test(`LIVE ${type}: FALSE/deadline survive reload and relogin, server timeout and retake`, async ({
    page,
    admin,
  }, info) => {
    const suffix = unique();
    const assessment = await api<Schema<'Assessment'>>(
      admin,
      'POST',
      '/admin/assessments',
      {
        courseId,
        lessonId: null,
        type,
        title: `Final ${type} ${suffix}`,
        timeLimitSeconds: 45,
      },
      201,
    );
    await api(
      admin,
      'POST',
      `/admin/assessments/${assessment.assessmentId}/questions`,
      { questionType: 'TRUE_FALSE', content: `False ${suffix}`, points: 1, correctAnswer: false },
      201,
    );
    await api(admin, 'PATCH', `/admin/assessments/${assessment.assessmentId}`, { ready: true });
    const account = await register(page, `Timed ${suffix}`);
    await login(page, account.email);
    await chooseSetup(page);
    await page.goto(`/assessments/${assessment.assessmentId}`);
    await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
    await page.getByRole('radio', { name: 'Sai', exact: true }).check();
    await expect(page.getByText('Đáp án đã được lưu.', { exact: true })).toBeVisible();
    const attemptUrl = page.url();
    const path = `/attempts/${attemptUrl.split('/').at(-1)}`;
    const before = await api<Schema<'Attempt'>>(page.request, 'GET', path);
    const resume = page.getByRole('dialog', { name: /bài kiểm tra đang làm dở/ })
      .getByRole('button', { name: 'Tiếp tục làm bài' });
    await page.reload();
    await resume.click();
    await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeChecked();
    await api(page.request, 'POST', '/auth/logout', undefined, 204);
    await login(page, account.email);
    await resume.click();
    await expect(page).toHaveURL(attemptUrl);
    await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeChecked();
    const after = await api<Schema<'Attempt'>>(page.request, 'GET', path);
    expect(after.deadlineAt).toBe(before.deadlineAt);
    await expect(page.getByText('ĐÃ HẾT GIỜ', { exact: true })).toBeVisible({ timeout: 55000 });
    await expect(page.getByText('1/1', { exact: true })).toBeVisible();
    const firstResult = page.url();
    await page.getByRole('link', { name: 'Làm lại', exact: true }).click();
    await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
    await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
    await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
    await expect(page.getByText('0/1', { exact: true })).toBeVisible();
    expect(page.url()).not.toBe(firstResult);
    await screenReceipt(page, info, `${type.toLowerCase()}-result`);
  });
}

test('LIVE last server-accepted save wins across two tabs, without revision API', async ({
  page,
  admin,
  context,
}) => {
  const fixture = await createLesson(admin, `Final tabs ${unique()}`);
  const account = await register(page, 'Tabs learner');
  await login(page, account.email);
  await chooseSetup(page);
  await page.goto(`/assessments/${fixture.assessment.assessmentId}`);
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('radio', { name: 'Đúng', exact: true })).toBeVisible();
  const attemptUrl = page.url();
  const second = await context.newPage();
  try {
    await second.goto(attemptUrl);
    await expect(second.getByRole('radio', { name: 'Sai', exact: true })).toBeVisible();
    const savedOne = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/answers'),
    );
    await page.getByRole('radio', { name: 'Đúng', exact: true }).check();
    expect((await savedOne).status()).toBe(200);
    const savedTwo = second.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/answers'),
    );
    await second.getByRole('radio', { name: 'Sai', exact: true }).check();
    expect((await savedTwo).status()).toBe(200);
    const accepted = await api<Schema<'Attempt'>>(
      page.request,
      'GET',
      `/attempts/${attemptUrl.split('/').at(-1)}`,
    );
    expect(accepted.answers).toEqual([
      { questionId: fixture.question.questionId, questionType: 'TRUE_FALSE', value: false },
    ]);
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeChecked();
    await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
    await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
    await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  } finally {
    await second.close();
  }
});

test('LIVE WITH BROWSER FAULT INJECTION #49: first save503 stays unsaved through GET until real ACK', async ({
  page,
  admin,
}, info) => {
  const fixture = await createLesson(admin, `Final fault49 ${unique()}`);
  const account = await register(page, 'Fault49 learner');
  await login(page, account.email);
  await chooseSetup(page);
  await page.goto(`/assessments/${fixture.assessment.assessmentId}`);
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeVisible();
  const path = `/attempts/${page.url().split('/').at(-1)}`;
  let injected = false;
  await page.route(`**/api/v1${path}/answers`, async (route) => {
    if (!injected && route.request().method() === 'PUT') {
      injected = true;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'FINAL_BROWSER_INJECTED_503',
          message: 'Final browser injected save503',
          errors: [],
        }),
      });
    } else await route.continue();
  });
  await page.getByRole('radio', { name: 'Sai', exact: true }).check();
  await expect(page.getByText('Final browser injected save503')).toBeVisible();
  await page.getByRole('button', { name: 'Cập nhật bài làm' }).click();
  await expect(page.getByText('Đáp án mới chưa lưu.')).toBeVisible();
  expect((await api<Schema<'Attempt'>>(page.request, 'GET', path)).answers).toHaveLength(0);
  await page.getByRole('button', { name: 'Lưu lại đáp án' }).click();
  await expect(page.getByText('Đáp án đã được lưu.', { exact: true })).toBeVisible();
  expect((await api<Schema<'Attempt'>>(page.request, 'GET', path)).answers).toEqual([
    { questionId: fixture.question.questionId, questionType: 'TRUE_FALSE', value: false },
  ]);
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
  await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  await info.attach('scope', {
    body: 'LIVE except first PUT answers503 injected at browser; GET/retry/submit use real Gateway APIs.',
    contentType: 'text/plain',
  });
  await screenReceipt(page, info, 'fault49-real-result');
});
