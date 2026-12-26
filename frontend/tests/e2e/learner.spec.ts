import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const uid = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
async function login(page: Page) {
  await page.goto('/login');
  await expect(page.getByRole('status', { name: 'Chế độ demo' })).toContainText('Bản xem thử');
  await page.getByLabel('Email', { exact: true }).fill('hung.demo@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('LearningDemo2026!');
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(page.getByRole('heading', { name: 'Chào Hưng' })).toBeVisible();
}

test('enrolled courses retain their levels and progress after switching and reloading', async ({
  page,
}) => {
  await login(page);
  await page.goto('/courses');
  const card = (name: string) => page.getByRole('article').filter({ hasText: name });
  await card('Tiếng Anh giao tiếp').getByRole('link', { name: 'Tham gia khóa học' }).click();
  await page.getByRole('radio', { name: 'A2', exact: true }).check();
  await page.getByRole('button', { name: 'Bắt đầu học' }).click();
  await expect(page.getByRole('heading', { name: 'Tiếng Anh giao tiếp', level: 1 })).toBeVisible();
  await page.goto('/courses');
  await expect(card('Tiếng Anh giao tiếp')).toContainText('A2');
  await expect(card('Tiếng Anh B1')).toContainText('/2 bài hoàn thành');
  await card('Tiếng Anh B1').getByRole('link', { name: 'Đổi trình độ' }).click();
  await page.getByRole('radio', { name: 'B2', exact: true }).check();
  await page.getByRole('button', { name: 'Lưu và vào học' }).click();
  await expect(page.getByRole('heading', { name: 'Tiếng Anh B1', level: 1 })).toBeVisible();
  await page.goto('/progress');
  const switcher = page.getByRole('combobox', { name: 'Chuyển khóa học' });
  await switcher.selectOption(uid(2));
  await page.reload();
  await expect(switcher).toHaveValue(uid(2));
  await expect(page.getByRole('heading', { name: 'Tiếng Anh giao tiếp' })).toBeVisible();
  await page.goto('/courses');
  await expect(card('Tiếng Anh B1')).toContainText('B2');
  await expect(card('Tiếng Anh giao tiếp')).toContainText('A2');
  await page.goto(`/lessons/${uid(203)}`);
  await expect(
    page.getByRole('heading', { name: 'A friendly conversation', level: 1 }),
  ).toBeVisible();
});

test('register → login → setup → lesson → Exercise/Result, save vocabulary and retake', async ({
  page,
}) => {
  const email = `learner-${crypto.randomUUID()}@example.com`;
  await page.goto('/register');
  await expect(page.getByRole('status', { name: 'Chế độ demo' })).toBeVisible();
  await page.getByLabel('Họ tên').fill('Lê Tiến Hưng');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('12345678');
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('12345678');
  await page.getByRole('button', { name: /Tạo tài khoản/ }).click();
  await expect(page.getByText('Đã tạo tài khoản. Vui lòng đăng nhập.')).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('12345678');
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await page.getByRole('link', { name: /Chọn khóa học và trình độ/ }).click();
  await page.getByRole('radio', { name: /Tiếng Anh B1/ }).check();
  await page.getByRole('radio', { name: 'B1', exact: true }).check();
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  await page.getByRole('link', { name: /Bắt đầu học/ }).click();
  await expect(page.getByRole('heading', { name: 'restaurant', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lưu từ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ lưu từ' })).toBeVisible();
  await page.getByRole('link', { name: /Đến bài tập cuối bài/ }).click();
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await page.getByRole('radio', { name: /Could I have the menu/ }).check();
  await page.getByRole('button', { name: /Câu tiếp theo/ }).click();
  await page.getByRole('radio', { name: 'Sai', exact: true }).check();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả bài tập' })).toBeVisible();
  await expect(page.getByText('2/2', { exact: true })).toBeVisible();
  const firstResult = page.url();
  await page.getByRole('link', { name: 'Làm lại', exact: true }).click();
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByText('0/2', { exact: true })).toBeVisible();
  expect(page.url()).not.toBe(firstResult);
  await page.goto('/progress');
  await expect(page.getByText('1/2 bài học hoàn thành', { exact: true })).toBeVisible();
  await page.goto('/vocabulary');
  await expect(page.getByRole('heading', { name: 'restaurant', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ lưu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bạn chưa lưu từ nào.' })).toBeVisible();
});

test('Quiz deadline and saved FALSE survive refresh and logout/login', async ({ page }) => {
  await login(page);
  await page.goto(`/assessments/${uid(510)}`);
  await page.getByRole('button', { name: /Bắt đầu lượt làm mới/ }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  const attemptUrl = page.url();
  await page.getByRole('radio', { name: /Could I have the menu/ }).check();
  await page.getByRole('button', { name: /Câu tiếp theo/ }).click();
  await page.getByRole('radio', { name: 'Sai', exact: true }).check();
  await expect(page.getByText('Đáp án đã được lưu.')).toBeVisible();
  const before = await page.evaluate(() => {
    const store = JSON.parse(sessionStorage.getItem('lt:demo:v2')!);
    return Object.values(store.attempts).map(
      (a) => (a as { data: { deadlineAt: string } }).data.deadlineAt,
    );
  });
  await page.reload();
  const prompt = page.getByRole('dialog', { name: /bài kiểm tra đang làm dở/ });
  await expect(prompt).toBeVisible();
  await expect(prompt.getByRole('button')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.click(10, 10);
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Tiếp tục làm bài' }).click();
  await expect(page.getByRole('radio', { name: /Could I have the menu/ })).toBeChecked();
  await page.getByRole('button', { name: /Câu tiếp theo/ }).click();
  await expect(page.getByRole('radio', { name: 'Sai', exact: true })).toBeChecked();
  await page.goto('/assessments');
  await prompt.getByRole('button', { name: 'Bỏ qua' }).click();
  const openTests = page.getByRole('region', { name: 'Bài đang làm dở' });
  await expect(openTests.getByRole('timer')).toBeVisible();
  await expect(openTests.getByText('2/2 câu')).toBeVisible();
  await openTests.getByRole('link', { name: /Tiếp tục làm bài/ }).click();
  await expect(page).toHaveURL(attemptUrl);
  await expect(prompt).not.toBeVisible();
  await expect(page.getByRole('radio', { name: /Could I have the menu/ })).toBeChecked();
  await page.goto('/profile');
  await prompt.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(prompt).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hồ sơ học viên' })).toBeVisible();
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
  await page.goto('/vocabulary');
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('hung.demo@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('LearningDemo2026!');
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Tiếp tục làm bài' }).click();
  await expect(page).toHaveURL(attemptUrl);
  await expect(page.getByRole('radio', { name: /Could I have the menu/ })).toBeChecked();
  const after = await page.evaluate(() => {
    const store = JSON.parse(sessionStorage.getItem('lt:demo:v2')!);
    return Object.values(store.attempts).map(
      (a) => (a as { data: { deadlineAt: string } }).data.deadlineAt,
    );
  });
  expect(after).toEqual(before);
});

test('mobile keyboard navigation restores focus when the menu closes', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Mobile menu only');
  await login(page);
  const toggle = page.locator('[aria-controls="learner-sidebar"]');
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
});

test('responsive screens and assets have no horizontal overflow', async ({ page }, testInfo) => {
  await login(page);
  for (const [name, path] of [
    ['dashboard', '/'],
    ['courses', '/courses'],
    ['profile', '/profile'],
    ['history', '/history'],
    ['lesson', `/lessons/${uid(201)}`],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    if (name === 'history') {
      const table = page.getByRole('region', { name: 'Bảng lịch sử học tập' });
      await expect(table.getByRole('link').first()).toBeVisible();
      expect(await table.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await expect(table.getByRole('link').first()).toBeInViewport();
    }
    const broken = await page.locator('img').evaluateAll((images) =>
      images
        .filter((img): img is HTMLImageElement => img instanceof HTMLImageElement)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.src),
    );
    expect(broken).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  }
});
