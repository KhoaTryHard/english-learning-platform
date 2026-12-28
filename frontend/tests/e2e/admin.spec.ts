import { expect, test, type Page } from '@playwright/test';

async function loginAdmin(page: Page) {
  await page.goto('/login');
  await expect(page.getByRole('status', { name: 'Chế độ demo' })).toContainText('Bản xem thử');
  await page.getByLabel('Email', { exact: true }).fill('admin.demo@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('LearningDemo2026!');
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
  await expect(page.getByRole('heading', { name: 'Tổng quan quản trị' })).toBeVisible();
}

test('Admin filters stay compact and clear within the filter panel', async ({ page }) => {
  await loginAdmin(page);
  for (const route of [
    'courses',
    'users',
    'modules',
    'lessons',
    'vocabulary',
    'learning-contents',
    'assessments',
    'statistics',
  ]) {
    await page.goto('/admin/' + route);
    const panel = page.locator('form.admin-toolbar-card');
    await expect(panel).toBeVisible();
    const controls = panel.locator('input, select, button');
    const boxes = await controls.evaluateAll((fields) =>
      fields.map((field) => {
        const { top, bottom } = field.getBoundingClientRect();
        return { top, bottom };
      }),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(2);
    const width = await panel.evaluate((el) => el.clientWidth);
    if (width >= 960) {
      expect(await panel.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(
        120,
      );
      for (const box of boxes) expect(Math.abs(box.bottom - boxes[0].bottom)).toBeLessThan(2);
    } else if (width < 600) {
      for (const [i, box] of boxes.entries()) {
        if (i) expect(box.top).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
      }
    }
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (route === 'statistics') continue;
    const search = panel.getByRole('searchbox');
    await search.fill('QA-filter');
    await panel.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(search).toHaveValue('');
  }
});

test('Admin routes, draft CRUD and Learner boundary on desktop/mobile (MOCK)', async ({
  page,
}, testInfo) => {
  await loginAdmin(page);
  await page.goto('/admin/courses');
  await page.getByRole('button', { name: 'Tạo mới' }).click();
  const editor = page.getByRole('dialog', { name: 'Tạo khóa học' });
  await expect(editor).toBeVisible();
  await editor.click({ position: { x: 12, y: 12 } });
  await expect(editor).toBeVisible();
  await page.getByLabel('Tên khóa học').fill('Course browser MOCK');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByRole('button', { name: 'Xem / sửa Course browser MOCK' })).toBeVisible();
  await page.getByRole('button', { name: 'Xem / sửa Course browser MOCK' }).click();
  await page.getByLabel('Xuất bản').check();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã xuất bản khóa học.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Xóa/i })).toHaveCount(0);
  await page.goto('/admin/import');
  await expect(page.getByLabel('Bài học đích')).toBeVisible();
  await page.getByRole('button', { name: 'Bài học (Word)' }).click();
  await expect(page.getByLabel('Chủ đề đích')).toBeVisible();
  await expect(page.getByLabel('Thứ tự bài học')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('admin-import.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.goto('/admin/users');
  await expect(page.getByRole('button', { name: 'Xem / sửa Hưng' })).toBeVisible();
  if (testInfo.project.name === 'mobile')
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('hung.demo@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('LearningDemo2026!');
  await page.getByRole('button', { name: /Đăng nhập/ }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Bạn chưa có quyền quản trị.' })).toBeVisible();
});
