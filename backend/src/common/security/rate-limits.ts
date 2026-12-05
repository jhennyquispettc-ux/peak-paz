import { Throttle } from '@nestjs/throttler';

export const GENERAL_LIMIT = { limit: 100, ttl: 60_000 };
export const STRICT_LIMIT = { limit: 5, ttl: 60_000 };
export const SENSITIVE_LIMIT = { limit: 10, ttl: 60_000 };

export const StrictRateLimit = () => Throttle({ default: STRICT_LIMIT });
export const SensitiveRateLimit = () => Throttle({ default: SENSITIVE_LIMIT });
