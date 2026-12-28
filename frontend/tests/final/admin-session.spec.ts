import { adminPassword, expect, login, test } from './support';

test('DN-08: independent tabs restore Admin and follow logout', async ({ page, context }) => {
  await login(page, 'admin@example.com', adminPassword());
  await page.goto('/admin/modules');
  const second = await context.newPage();
  const identity = second.waitForResponse((res) => res.url().endsWith('/api/v1/auth/me'));
  await second.goto('/admin/lessons');
  const response = await identity;
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('no-store');
  expect((await response.json()).role).toBe('ADMIN');
  for (const tab of [page, second]) {
    await tab.reload();
    await expect(tab.getByRole('button', { name: 'Áp dụng' })).toBeVisible();
  }
  await expect(page).toHaveURL(/\/admin\/modules$/);
  await expect(second).toHaveURL(/\/admin\/lessons$/);
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(second).toHaveURL(/\/login$/);
  expect((await second.request.get('/api/v1/auth/me')).status()).toBe(401);
});
