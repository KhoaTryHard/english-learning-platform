import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import {
  test, expect, api, adminPassword, login, register, chooseSetup,
  createLesson, importWords, courseId, screenReceipt, unique,
} from './support';

async function audit(page: Page, info: TestInfo, screen: string) {
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.locator('.state.loading')).toHaveCount(0);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  // Keep reports free of account data/HTML. Selectors and rule IDs are sufficient
  // to locate a failure; incomplete/manual rules are recorded, not called PASS.
  await info.attach(`accessibility-${screen}`, {
    body: JSON.stringify({
      screen, url: new URL(page.url()).pathname,
      violations: results.violations.map(({ id, impact, nodes }) => ({
        id, impact, targets: nodes.map(({ target }) => target),
      })),
      manualReviewRules: results.incomplete.map(({ id }) => id),
    }), contentType: 'application/json',
  });
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(n => n.target) })), screen).toEqual([]);
  const linkOnlyWebKit = info.project.use.browserName === 'webkit'
    && (screen === 'forbidden' || screen === 'not-found');
  // Windows headless WebKit does not Tab to plain links, including a minimal
  // standalone <a href> fixture. Keep this platform gap explicit for review.
  if (linkOnlyWebKit) {
    await info.attach(`keyboard-manual-${screen}`, {
      body: JSON.stringify({ screen, status: 'MANUAL_REQUIRED',
        reason: 'Windows headless WebKit link-only Tab navigation is unavailable; verify in target Safari with keyboard navigation enabled.' }),
      contentType: 'application/json',
    });
  } else {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => {
    const active = document.activeElement;
    return active !== document.body && active instanceof HTMLElement && active.getClientRects().length > 0;
    }), `${screen}: keyboard reaches a visible control`).toBe(true);
  }
  await screenReceipt(page, info, `a11y-${screen}`);
}

test('LIVE accessibility: public and Learner routes, empty/data/error and flashcards', async ({ page, admin }, info) => {
  test.setTimeout(300000);
  await audit(page, info, 'login');
  await page.goto('/register');
  await audit(page, info, 'register');
  const fixture = await createLesson(admin, `Accessibility ${unique()}`);
  const words = await importWords(admin, fixture.lesson.lessonId);
  const account = await register(page, 'Accessibility learner');
  await login(page, account.email);
  await page.goto('/');
  await audit(page, info, 'dashboard-no-setup');
  await page.goto('/setup');
  await audit(page, info, 'setup');
  await chooseSetup(page);
  for (const [screen, path] of [
    ['dashboard', '/'], ['profile', '/profile'], ['courses', '/courses'],
    ['course', `/courses/${courseId}`], ['lesson', `/lessons/${fixture.lesson.lessonId}`],
    ['assessments', '/assessments'], ['assessment', `/assessments/${fixture.assessment.assessmentId}`],
    ['progress', '/progress'], ['history-empty', '/history'], ['vocabulary-empty', '/vocabulary'],
  ]) {
    await page.goto(path);
    await audit(page, info, screen);
  }
  await api(page.request, 'PUT', `/me/vocabulary/${words[0].vocabularyId}`);
  await page.goto('/vocabulary');
  await expect(page.getByRole('button', { name: 'Học Flashcard', exact: true })).toBeVisible();
  await audit(page, info, 'vocabulary-data');
  await page.getByRole('button', { name: 'Học Flashcard', exact: true }).click();
  await audit(page, info, 'flashcards');
  await page.goto(`/assessments/${fixture.assessment.assessmentId}`);
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeVisible();
  await audit(page, info, 'attempt');
  await page.getByRole('radio', { name: 'Sai', exact: true }).check();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]+$/);
  await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  await audit(page, info, 'result');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Bạn chưa có quyền quản trị.' })).toBeVisible();
  await audit(page, info, 'forbidden');
  await page.goto('/unknown-accessibility-route');
  await audit(page, info, 'not-found');
});

test('LIVE accessibility: every Admin route with real backend', async ({ page }, info) => {
  test.setTimeout(300000);
  await login(page, 'admin@example.com', adminPassword());
  for (const route of ['', '/users', '/courses', '/modules', '/lessons', '/vocabulary', '/learning-contents', '/assessments', '/statistics', '/import']) {
    await page.goto('/admin' + route);
    await audit(page, info, 'admin' + (route.replace('/', '-') || '-home'));
  }
});
