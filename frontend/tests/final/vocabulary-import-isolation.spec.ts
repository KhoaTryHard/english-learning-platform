import {
  test,
  expect,
  api,
  all,
  origin,
  password,
  courseId,
  levelId,
  otherCourseId,
  otherLevelId,
  register,
  login,
  createLesson,
  importWords,
  chooseSetup,
  unique,
} from './support';
import type { Schema } from '../../src/shared/api/client';

test('LIVE_WITH_DELAY_INJECTION: an A import cannot save into B after SPA logout/login', async ({
  page,
  admin,
  playwright,
}, info) => {
  await info.attach('scope', {
    body: 'LIVE APIs and SPA account switch. Only one actual A lesson response is delayed after route.fetch; no fabricated response body or document navigation during the hold.',
    contentType: 'text/plain',
  });
  const fixture = await createLesson(admin, `Import isolation ${unique()}`);
  await importWords(admin, fixture.lesson.lessonId);
  const accountA = await register(page, 'Import A');
  const accountB = { email: `import-b-${unique()}@example.com`, password, fullName: 'Import B' };
  const independent = await playwright.request.newContext({ baseURL: origin });
  let profileB: Schema<'Profile'>;
  try {
    profileB = await api<Schema<'Profile'>>(independent, 'POST', '/auth/register', accountB, 201);
    await api(independent, 'POST', '/auth/login', { email: accountB.email, password });
    await api(independent, 'PUT', '/me/learning-setup', {
      courseId: otherCourseId,
      levelId: otherLevelId,
    });
  } finally {
    await independent.dispose();
  }
  await login(page, accountA.email);
  await chooseSetup(page, courseId, levelId);
  await page.goto('/vocabulary');
  await expect(page.getByText('Bạn chưa lưu từ nào.', { exact: true })).toBeVisible();
  const documentBefore = await page.evaluateHandle(() => document);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let captured!: () => void;
  const capture = new Promise<void>((resolve) => {
    captured = resolve;
  });
  let finished!: () => void;
  const delivery = new Promise<void>((resolve) => {
    finished = resolve;
  });
  const writes: string[] = [];
  const onRequest = (request: import('@playwright/test').Request) => {
    if (
      request.method() === 'PUT' &&
      new URL(request.url()).pathname.startsWith('/api/v1/me/vocabulary/')
    ) {
      writes.push(new URL(request.url()).pathname);
    }
  };
  page.on('request', onRequest);
  await page.route(`**/api/v1/lessons/${fixture.lesson.lessonId}`, async (route) => {
    try {
      const response = await route.fetch();
      expect(response.status(), 'Held A lesson uses actual owner success').toBe(200);
      captured();
      await held;
      await route.fulfill({ response });
    } finally {
      finished();
    }
  });
  try {
    await page.getByRole('button', { name: 'Nạp từ vựng từ khóa học để học Flashcard' }).click();
    await capture;
    expect(writes).toEqual([]);
    const menu = page.locator('[aria-controls="learner-sidebar"]');
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Chào mừng trở lại.' })).toBeVisible();
    // Stay in this document: login() calls goto(), which would mask the original race.
    await page.getByLabel('Email', { exact: true }).fill(accountB.email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: /Đăng nhập/ }).click();
    await expect(page).toHaveURL(/\/vocabulary$/);
    await expect(page.getByRole('heading', { name: 'Từ vựng của tôi', exact: true })).toBeVisible();
    expect((await api<Schema<'Profile'>>(page.request, 'GET', '/me/profile')).userId).toBe(
      profileB.userId,
    );
    expect(await page.evaluate((oldDocument) => oldDocument === document, documentBefore)).toBe(
      true,
    );
    release();
    await delivery;
    // Observe after the delayed continuation and real server writes would have settled.
    for (let check = 0; check < 3; check++) {
      await page.waitForTimeout(400);
      expect(await all<Schema<'SavedVocabulary'>>(page.request, '/me/vocabulary')).toEqual([]);
      expect(writes).toEqual([]);
    }
    await expect(page.getByText('Bạn chưa lưu từ nào.', { exact: true })).toBeVisible();
  } finally {
    release();
    page.off('request', onRequest);
    await page.unrouteAll({ behavior: 'wait' });
    await documentBefore.dispose();
  }
});
