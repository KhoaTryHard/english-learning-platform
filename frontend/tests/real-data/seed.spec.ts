import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd(), '..');
const project = process.env.REAL_DATA_PROJECT || 'khoa-backlog-demo-realdata';
const dataDir = process.env.REAL_DATA_DIR || resolve(root, '.local/real-data');
const state = JSON.parse(readFileSync(resolve(dataDir, `${project}-state.json`), 'utf8'));
const passwords = JSON.parse(
  readFileSync(resolve(root, '.secrets', `${project}-learners.json`), 'utf8'),
);

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
  await expect(page.locator('.mock-banner')).toHaveCount(0);
}

test('source MP3 decodes, plays and seeks in a real seeded lesson', async ({ page }) => {
  // Learner 13 belongs to Listening; use the first published lesson.
  await login(page, 'realdata-13@example.com', passwords['learner-13']);
  await page.goto(`/lessons/${state.ids['course-1/lesson-01']}`);
  await expect(
    page.getByRole('heading', { name: /Bus stop and presentation/, level: 1 }),
  ).toBeVisible();
  const audio = page.locator('audio');
  await expect(audio).toHaveAttribute('src', '/seed-media/toeic-upgrade/track-073.mp3');
  await audio.evaluate(async (element: HTMLAudioElement) => {
    element.muted = true;
    await element.play();
  });
  await expect
    .poll(() => audio.evaluate((e: HTMLAudioElement) => e.currentTime))
    .toBeGreaterThan(0.1);
  await audio.evaluate((e: HTMLAudioElement) => {
    e.currentTime = 5;
  });
  await expect
    .poll(() => audio.evaluate((e: HTMLAudioElement) => e.currentTime))
    .toBeGreaterThan(4.5);
  expect(await audio.evaluate((e: HTMLAudioElement) => e.error === null && e.duration > 5)).toBe(
    true,
  );
  await audio.evaluate((e: HTMLAudioElement) => e.pause());
  await page.screenshot({ path: resolve(dataDir, 'browser-listening.png'), fullPage: true });
});

test('seeded history, results, progress and saved vocabulary render', async ({ page }) => {
  await login(page, 'realdata-16@example.com', passwords['learner-16']);
  for (const path of ['/history', '/progress', '/vocabulary', '/assessments']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByText('Dịch vụ đang tạm gián đoạn.', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  const attempt = Object.values(state.attempts).find(
    (value) => (value as { userKey: string }).userKey === 'learner-16',
  ) as { result: { resultId: string } };
  await page.goto(`/results/${attempt.result.resultId}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.screenshot({ path: resolve(dataDir, 'browser-result.png'), fullPage: true });
});

test('admin views real content, assessments, imports and statistics', async ({ page }) => {
  await login(
    page,
    'admin@example.com',
    readFileSync(resolve(root, '.secrets/admin_password'), 'utf8').trim(),
  );
  for (const path of [
    '/admin/courses',
    '/admin/lessons',
    '/admin/assessments',
    '/admin/import',
    '/admin/statistics',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Dịch vụ đang tạm gián đoạn.', { exact: true })).toHaveCount(0);
  }
  await expect(page.getByText('30', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: resolve(dataDir, 'browser-statistics.png'), fullPage: true });
});
