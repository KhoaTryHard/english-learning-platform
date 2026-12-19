import { test as base, expect } from '@playwright/test';
import type { APIRequestContext, Page, TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page as ApiPage, Schema } from '../../src/shared/api/client';

export const origin = 'http://127.0.0.1:5173';
export const courseId = '10000000-0000-4000-8000-000000000001';
export const levelId = '10000000-0000-4000-8000-000000000002';
export const otherCourseId = '20000000-0000-4000-8000-000000000001';
export const otherLevelId = '20000000-0000-4000-8000-000000000002';
export const password = 'FinalBrowserLearning2026!';
export const unique = () => crypto.randomUUID().slice(0, 12);

export function stackRoot() {
  const root = process.env.FINAL_STACK_ROOT;
  if (!root)
    throw new Error(
      'FINAL_STACK_ROOT must point to the provisioned isolated Docker TEST checkout.',
    );
  return root;
}

export function adminPassword() {
  const value = readFileSync(resolve(stackRoot(), '.secrets/admin_password'), 'utf8').trim();
  if (!value) throw new Error('The TEST Admin password file is empty.');
  return value;
}

export const fixturePath = (name: string) => resolve(stackRoot(), 'docs/fixtures', name);

export async function api<T = unknown>(
  context: APIRequestContext,
  method: string,
  path: string,
  data?: unknown,
  expected = 200,
  headers: Record<string, string> = {},
): Promise<T> {
  let token: string | undefined;
  if (!['GET', 'HEAD'].includes(method)) {
    const csrf = await context.get('/api/v1/auth/csrf', { headers: { Origin: origin } });
    expect(csrf.status(), 'GET CSRF').toBe(200);
    token = ((await csrf.json()) as Schema<'CsrfResponse'>).csrfToken;
  }
  const response = await context.fetch('/api/v1' + path, {
    method,
    data,
    headers: { Origin: origin, ...(token ? { 'X-CSRF-Token': token } : {}), ...headers },
  });
  // Deliberately exclude response bodies, passwords, cookies and CSRF from failure messages.
  expect(response.status(), `${method} ${path.split('?')[0]}`).toBe(expected);
  return (response.status() === 204 ? undefined : await response.json()) as T;
}

export async function all<T>(context: APIRequestContext, path: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; ; page++) {
    const result = await api<ApiPage<T>>(
      context,
      'GET',
      `${path}${path.includes('?') ? '&' : '?'}page=${page}&size=100`,
    );
    rows.push(...result.items);
    if (page + 1 >= result.totalPages) return rows;
  }
}

export const test = base.extend<{ admin: APIRequestContext }>({
  admin: async ({ playwright }, runFixture) => {
    const context = await playwright.request.newContext({ baseURL: origin });
    try {
      await api(context, 'POST', '/auth/login', {
        email: 'admin@example.com',
        password: adminPassword(),
      });
      await runFixture(context);
    } finally {
      await context.dispose();
    }
  },
});
export { expect };

test.beforeEach(async ({ page }) => {
  stackRoot(); // Missing prerequisites fail, never skip.
  page.setDefaultTimeout(15000);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Chào mừng trở lại.' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Chế độ demo' })).toHaveCount(0);
  await expect(page.locator('.mock-banner')).toHaveCount(0);
});

export async function login(page: Page, email: string, secret = password) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(secret);
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
}

export async function register(page: Page, label: string) {
  const email = `final-${unique()}@example.com`;
  const profile = await api<Schema<'Profile'>>(
    page.request,
    'POST',
    '/auth/register',
    { email, password, fullName: label },
    201,
  );
  return { email, profile };
}

export async function chooseSetup(page: Page, course = courseId, level = levelId) {
  await page.goto(`/setup?courseId=${course}`);
  await page.locator(`input[name="course"][value="${course}"]`).check();
  await page.locator(`input[name="level"][value="${level}"]`).check();
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  await expect(page).toHaveURL(new RegExp(`/courses/${course}$`));
}

export async function createLesson(admin: APIRequestContext, label: string) {
  await api(admin, 'PATCH', `/admin/courses/${courseId}`, { published: true });
  const module = await api<Schema<'Module'>>(
    admin,
    'POST',
    '/admin/modules',
    {
      courseId,
      title: `${label} Module`,
      orderNo: Math.floor(Date.now() / 1000),
    },
    201,
  );
  await api(admin, 'PATCH', `/admin/modules/${module.moduleId}`, { published: true });
  const lesson = await api<Schema<'Lesson'>>(
    admin,
    'POST',
    '/admin/lessons',
    {
      moduleId: module.moduleId,
      title: `${label} Lesson`,
      content: 'Nội dung từ owner API thật.',
      orderNo: 1,
    },
    201,
  );
  const assessment = await api<Schema<'Assessment'>>(
    admin,
    'POST',
    '/admin/assessments',
    {
      courseId,
      lessonId: lesson.lessonId,
      type: 'EXERCISE',
      title: `${label} Exercise`,
      timeLimitSeconds: null,
    },
    201,
  );
  const question = await api<Schema<'TrueFalseQuestion'>>(
    admin,
    'POST',
    `/admin/assessments/${assessment.assessmentId}/questions`,
    {
      questionType: 'TRUE_FALSE',
      content: `${label} False question`,
      points: 1,
      correctAnswer: false,
    },
    201,
  );
  await api(admin, 'PATCH', `/admin/assessments/${assessment.assessmentId}`, { ready: true });
  await api(admin, 'PATCH', `/admin/lessons/${lesson.lessonId}`, { published: true });
  return { module, lesson, assessment, question };
}

export async function importWords(admin: APIRequestContext, lesson: string) {
  const csrf = await api<Schema<'CsrfResponse'>>(admin, 'GET', '/auth/csrf');
  const response = await admin.post('/api/v1/admin/imports/vocabulary', {
    headers: { Origin: origin, 'X-CSRF-Token': csrf.csrfToken },
    multipart: {
      lessonId: lesson,
      file: {
        name: 'vocabulary-valid.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: readFileSync(fixturePath('vocabulary-valid.xlsx')),
      },
    },
  });
  expect(response.status(), 'Import vocabulary fixture').toBe(201);
  const outcome = (await response.json()) as Schema<'ImportOutcome'>;
  expect(outcome.createdCount).toBe(2);
  for (const id of outcome.createdIds)
    await api(admin, 'PATCH', `/admin/vocabulary/${id}`, { published: true });
  return all<Schema<'Vocabulary'>>(admin, `/admin/vocabulary?lessonId=${lesson}`);
}

export async function finishAttempt(
  context: APIRequestContext,
  assessmentId: string,
  questionId: string,
  value = false,
) {
  const attempt = await api<Schema<'Attempt'>>(
    context,
    'POST',
    `/assessments/${assessmentId}/attempts`,
    undefined,
    201,
    { 'Idempotency-Key': crypto.randomUUID() },
  );
  await api(context, 'PUT', `/attempts/${attempt.attemptId}/answers`, {
    answers: [{ questionId, questionType: 'TRUE_FALSE', value }],
  });
  return api<Schema<'Result'>>(context, 'POST', `/attempts/${attempt.attemptId}/submit`);
}

export async function screenReceipt(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'No page horizontal overflow',
  ).toBe(true);
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
}

export async function keyboardMenu(page: Page) {
  const toggle = page.locator('[aria-controls="learner-sidebar"]');
  if (await toggle.isVisible()) {
    await toggle.focus();
    await page.keyboard.press('Enter');
    const courses = page
      .getByRole('navigation', { name: 'Điều hướng chính' })
      .getByRole('link', { name: 'Khóa học', exact: true });
    await courses.focus();
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await courses.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByRole('main')).toBeFocused();
  } else {
    await page.locator('.skip-link').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  }
}
