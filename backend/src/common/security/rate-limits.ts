import { ExecutionContext } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

export const GENERAL_LIMIT = { limit: 100, ttl: 60_000 };
export const STRICT_LIMIT = { limit: 5, ttl: 60_000 };
export const SENSITIVE_LIMIT = { limit: 10, ttl: 60_000 };

export const bucketKey =
  (bucket: string) =>
  (_context: ExecutionContext, tracker: string): string =>
    `${bucket}:${tracker}`;

export const generalBucketKey = bucketKey('general');
export const strictBucketKey = bucketKey('strict');
export const sensitiveBucketKey = bucketKey('sensitive');

export const StrictRateLimit = () =>
  Throttle({ default: { ...STRICT_LIMIT, generateKey: strictBucketKey } });
export const SensitiveRateLimit = () =>
  Throttle({
    default: { ...SENSITIVE_LIMIT, generateKey: sensitiveBucketKey },
  });

export const rateLimitMessage = (
  _context: ExecutionContext,
  detail: { timeToBlockExpire: number },
): string =>
  `Realizaste demasiadas solicitudes. Intenta nuevamente en ${detail.timeToBlockExpire} segundos.`;
