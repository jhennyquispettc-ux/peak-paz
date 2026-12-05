import { maskEmail } from './mask-email.js';

describe('maskEmail', () => {
  it('keeps the first letters and the domain', () => {
    expect(maskEmail('maria.lopez@example.com')).toBe('ma***@example.com');
  });

  it('masks a one letter local part', () => {
    expect(maskEmail('a@example.com')).toBe('a***@example.com');
  });

  it('masks text that is not an email', () => {
    expect(maskEmail('not-an-email')).toBe('***');
  });
});
