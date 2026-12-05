import { isLocked } from './login-lockout.js';

describe('isLocked', () => {
  const now = new Date('2026-01-01T10:00:00Z');

  it('is not locked without a lock date', () => {
    expect(isLocked(null, now)).toBe(false);
  });

  it('is locked until the lock date passes', () => {
    expect(isLocked(new Date('2026-01-01T10:00:01Z'), now)).toBe(true);
    expect(isLocked(new Date('2026-01-01T10:00:00Z'), now)).toBe(false);
    expect(isLocked(new Date('2026-01-01T09:59:59Z'), now)).toBe(false);
  });
});
