import { render, screen } from '@testing-library/react';
import { ApiFailure } from '../api/client';
import { ErrorState, FormError } from './States';
import { importIssueText } from './messages';

it('distinguishes a rejected login from an expired session without exposing server text', () => {
  const { rerender } = render(
    <FormError error={new ApiFailure(401, 'INVALID_CREDENTIALS', 'JWT error')} />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không chính xác.');
  rerender(<FormError error={new ApiFailure(401, 'SESSION_INVALID', 'JWT error')} />);
  expect(screen.getByRole('alert')).toHaveTextContent('đăng nhập lại');
  expect(screen.getByRole('alert')).not.toHaveTextContent('JWT');
});

it('shows a Vietnamese field label once and hides unknown fields and diagnostics', () => {
  const issue = {
    field: 'timeLimitSeconds',
    code: 'INVALID',
    message: 'Positive time limit required',
  };
  render(
    <FormError
      error={
        new ApiFailure(400, 'VALIDATION_ERROR', 'Internal trace', [
          issue,
          issue,
          { ...issue, field: 'requestBody' },
        ])
      }
    />,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('alert')).toHaveTextContent('số giây lớn hơn 0');
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    /timeLimitSeconds|requestBody|trace|required/,
  );
});

it('keeps retry available without showing backend details', () => {
  render(
    <ErrorState
      error={new ApiFailure(503, 'UNAVAILABLE', 'Service stack trace')}
      retry={() => undefined}
    />,
  );
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  expect(screen.getByRole('alert')).not.toHaveTextContent('stack trace');
});

it.each([
  ['Không hỗ trợ merged cell', 'Bỏ gộp ô'],
  ['Header phải đúng thứ tự', 'thứ tự các cột'],
  ['Trùng tên hoặc thứ tự 42 trong Module', 'thứ tự 42 trong chủ đề'],
  ['Từ đã có trong Lesson', 'Từ và nghĩa này đã có trong bài học'],
  ['Greetings — Tên bài cần kiểu Heading 1 hoặc Title', 'Tiêu đề 1'],
  ['Transaction đã rollback', 'Chưa lưu thay đổi'],
  ['ZIP entry không hợp lệ', 'Tạo lại tệp theo mẫu'],
])('explains the import problem %s', (message, expected) => {
  expect(importIssueText(message)).toContain(expected);
});
