import { createHash, createHmac, randomBytes } from 'node:crypto';

export function hashToken(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function newNonce(): string {
  return randomBytes(32).toString('hex');
}

export function emailToken(
  secret: string,
  userId: string,
  nonce: string,
): string {
  return createHmac('sha256', secret)
    .update(`email-verification:${userId}:${nonce}`)
    .digest('hex');
}
