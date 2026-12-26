export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;
export const PASSWORD_HINT = `Mật khẩu phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`;

export const PASSWORD_TOO_LONG = 'Mật khẩu quá dài. Hãy dùng ít ký tự hơn.';

export function passwordError(password: string): string | undefined {
  if ([...password].length < MIN_PASSWORD_LENGTH) return PASSWORD_HINT;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return PASSWORD_TOO_LONG;
}

export function registrationIssue(
  email: string,
  password: string,
  confirmation: string,
  fullName: string,
) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254)
    return { field: 'email', message: 'Vui lòng nhập email hợp lệ, tối đa 254 ký tự.' };
  if ([...fullName.trim()].length > 100)
    return { field: 'fullName', message: 'Họ tên không được vượt quá 100 ký tự.' };
  const issue = passwordError(password);
  if (issue) return { field: 'password', message: issue };
  if (password !== confirmation)
    return { field: 'confirmation', message: 'Mật khẩu xác nhận chưa khớp.' };
}
export function validateRegistration(...args: Parameters<typeof registrationIssue>) {
  return registrationIssue(...args)?.message;
}
