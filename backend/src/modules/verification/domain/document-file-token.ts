import { createHmac, timingSafeEqual } from 'node:crypto';

export const FILE_LINK_SECONDS = 15 * 60;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface DocumentFileClaims {
  reviewId: string;
  documentId: string;
}

function signature(secret: string, payload: string): Buffer {
  return createHmac('sha256', secret)
    .update(`document-file:${payload}`)
    .digest();
}

export function signDocumentFile(
  secret: string,
  reviewId: string,
  documentId: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const expires = nowSeconds + FILE_LINK_SECONDS;
  const payload = `${reviewId}.${documentId}.${expires}`;
  return `${payload}.${signature(secret, payload).toString('base64url')}`;
}

export function readDocumentFileToken(
  secret: string,
  token: string,
  nowSeconds = Date.now() / 1000,
): DocumentFileClaims | null {
  const [reviewId, documentId, expires, received, ...rest] = token.split('.');
  if (
    rest.length ||
    !UUID_PATTERN.test(reviewId ?? '') ||
    !UUID_PATTERN.test(documentId ?? '') ||
    !/^\d{1,12}$/.test(expires ?? '') ||
    !received
  ) {
    return null;
  }
  const expected = signature(secret, `${reviewId}.${documentId}.${expires}`);
  const provided = Buffer.from(received, 'base64url');
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected) ||
    Number(expires) < nowSeconds
  ) {
    return null;
  }
  return { reviewId, documentId };
}
