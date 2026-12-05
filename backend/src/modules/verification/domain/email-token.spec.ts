import { emailToken, hashToken, newNonce } from './email-token.js';

describe('email token', () => {
  it('is stable for the same secret, user and nonce', () => {
    expect(emailToken('s', 'u', 'n')).toBe(emailToken('s', 'u', 'n'));
  });

  it('changes when the secret, user or nonce changes', () => {
    const base = emailToken('s', 'u', 'n');
    expect(emailToken('x', 'u', 'n')).not.toBe(base);
    expect(emailToken('s', 'x', 'n')).not.toBe(base);
    expect(emailToken('s', 'u', 'x')).not.toBe(base);
  });

  it('hashes to 64 hexadecimal characters', () => {
    expect(hashToken('abc')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('generates different nonces', () => {
    expect(newNonce()).not.toBe(newNonce());
  });
});
