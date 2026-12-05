import { ExecutionContext } from '@nestjs/common';
import {
  generalBucketKey,
  rateLimitMessage,
  sensitiveBucketKey,
  strictBucketKey,
} from './rate-limits.js';

function contextOf(className: string, handlerName: string): ExecutionContext {
  class Target {}
  Object.defineProperty(Target, 'name', { value: className });
  const handler = () => undefined;
  Object.defineProperty(handler, 'name', { value: handlerName });
  return {
    getClass: () => Target,
    getHandler: () => handler,
  } as unknown as ExecutionContext;
}

describe('rate limit keys', () => {
  const login = contextOf('AuthController', 'login');
  const register = contextOf('AuthController', 'register');
  const resend = contextOf('AccountVerificationController', 'resend');
  const routes = contextOf('RoutesController', 'findAll');

  it('shares the general bucket across handlers for the same ip', () => {
    expect(generalBucketKey(routes, '10.0.0.1')).toBe(
      generalBucketKey(login, '10.0.0.1'),
    );
  });

  it('shares the strict bucket across auth handlers and controllers', () => {
    expect(strictBucketKey(login, '10.0.0.1')).toBe(
      strictBucketKey(register, '10.0.0.1'),
    );
    expect(strictBucketKey(login, '10.0.0.1')).toBe(
      strictBucketKey(resend, '10.0.0.1'),
    );
  });

  it('separates buckets by ip and by kind of limit', () => {
    expect(generalBucketKey(routes, '10.0.0.1')).not.toBe(
      generalBucketKey(routes, '10.0.0.2'),
    );
    const keys = new Set([
      generalBucketKey(login, '10.0.0.1'),
      strictBucketKey(login, '10.0.0.1'),
      sensitiveBucketKey(login, '10.0.0.1'),
    ]);
    expect(keys.size).toBe(3);
  });

  it('writes a formal message without internal names', () => {
    const message = rateLimitMessage(login, { timeToBlockExpire: 42 });
    expect(message).toBe(
      'Realizaste demasiadas solicitudes. Intenta nuevamente en 42 segundos.',
    );
    expect(message).not.toContain('Exception');
  });
});
