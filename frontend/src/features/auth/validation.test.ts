import { passwordError, validateRegistration } from './validation';

describe('DD-01 password constraints', () => {
  it('counts Unicode code points and UTF-8 bytes separately', () => {
    expect(passwordError('a'.repeat(7))).toContain('8');
    expect(passwordError('a'.repeat(8))).toBeUndefined();
    expect(passwordError('😀'.repeat(7))).toContain('8');
    expect(passwordError('😀'.repeat(8))).toBeUndefined();
    expect(passwordError('a'.repeat(72))).toBeUndefined();
    expect(passwordError('😀'.repeat(18))).toBeUndefined();
    expect(passwordError('😀'.repeat(19))).toContain('quá dài');
    expect(passwordError('a'.repeat(73))).toContain('quá dài');
  });
  it('preserves whitespace in passwords and accepts an optional name', () => {
    expect(
      validateRegistration(' learner@example.com ', ' '.repeat(8), ' '.repeat(8), ''),
    ).toBeUndefined();
    expect(validateRegistration('a@example.com', 'LearningDemo2026!', 'different', '')).toContain(
      'khớp',
    );
    expect(
      validateRegistration('not-email', 'LearningDemo2026!', 'LearningDemo2026!', ''),
    ).toContain('email');
  });
});
