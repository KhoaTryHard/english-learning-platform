import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../app/App';
import { demoStore } from '../../../tests/setup';
import { demoId, DEMO_EMAIL, DEMO_PASSWORD } from '../../mocks/data';

it('restores a protected URL after login without implicit registration login', async () => {
  demoStore.currentUserId = null;
  window.history.replaceState({}, '', '/profile');
  const user = userEvent.setup();
  render(<App />);
  await user.type(await screen.findByLabelText('Email'), DEMO_EMAIL);
  await user.type(screen.getByLabelText('Mật khẩu', { exact: true }), DEMO_PASSWORD);
  await user.click(screen.getByRole('button', { name: /Đăng nhập/ }));
  await screen.findByRole('heading', { name: 'Hồ sơ học viên' });
  expect(window.location.pathname).toBe('/profile');
});

it('opens the learner home when a learner signs in after an admin signs out', async () => {
  demoStore.currentUserId = demoId(901);
  window.history.replaceState({}, '', '/admin/statistics');
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }));
  await user.type(await screen.findByLabelText('Email'), DEMO_EMAIL);
  await user.type(screen.getByLabelText('Mật khẩu', { exact: true }), DEMO_PASSWORD);
  await user.click(screen.getByRole('button', { name: /Đăng nhập/ }));
  await screen.findByRole('heading', { name: /^Chào / });
  expect(window.location.pathname).toBe('/');
  expect(screen.queryByText('Bạn chưa có quyền quản trị.')).not.toBeInTheDocument();
});
