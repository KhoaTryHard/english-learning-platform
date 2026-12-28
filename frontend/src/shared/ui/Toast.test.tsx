import { act, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider, useToast } from './Primitives';
function Actions() {
  const { push } = useToast();
  return (
    <>
      <button onClick={() => push('Đã lưu.', 'success')}>Lưu</button>
      <button onClick={() => push('Lỗi.', 'error')}>Lỗi</button>
    </>
  );
}
it('deduplicates messages, pauses when focused and keeps errors until dismissed', () => {
  vi.useFakeTimers();
  try {
    render(
      <ToastProvider>
        <Actions />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('Lưu'));
    fireEvent.click(screen.getByText('Lưu'));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const close = screen.getByLabelText('Đóng thông báo');
    fireEvent.focus(close);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText('Đã lưu.')).toBeInTheDocument();
    fireEvent.blur(close);
    fireEvent.click(screen.getByText('Lỗi'));
    act(() => vi.advanceTimersByTime(4001));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi.');
    fireEvent.click(screen.getByLabelText('Đóng thông báo'));
    expect(screen.queryByRole('alert')).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
