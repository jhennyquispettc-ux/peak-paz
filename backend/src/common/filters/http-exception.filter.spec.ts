import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { DomainError } from '../domain/domain-error.js';
import { ValidationFailedException } from '../exceptions/validation-failed.exception.js';
import type { SecurityEvents } from '../security/security-events.service.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

interface Captured {
  status: number;
  contentType: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function run(
  exception: unknown,
  events?: Partial<SecurityEvents>,
  url = '/api/auth/register?token=secret',
): Captured {
  const captured = { headers: {} } as Captured;
  const response = {
    setHeader: (name: string, value: string) => {
      captured.headers[name] = value;
    },
    status: (status: number) => {
      captured.status = status;
      return response;
    },
    type: (type: string) => {
      captured.contentType = type;
      return response;
    },
    json: (body: Record<string, unknown>) => {
      captured.body = body;
    },
  };
  const request = { originalUrl: url, method: 'POST', ip: '203.0.113.7' };
  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter(
    'https://peakpaz.example/',
    events as SecurityEvents,
  ).catch(exception, host);
  return captured;
}

class SampleDomainError extends DomainError {
  constructor(code: string) {
    super(code, 'Only 2 seats are left in this departure.');
  }
}

describe('HttpExceptionFilter', () => {
  it('translates a framework free domain error with the catalog status', () => {
    const result = run(new SampleDomainError('NOT_ENOUGH_SEATS'));

    expect(result.status).toBe(409);
    expect(result.contentType).toBe('application/problem+json');
    expect(result.body).toEqual({
      type: 'https://peakpaz.example/errores/not-enough-seats',
      title: 'Cupos insuficientes',
      status: 409,
      detail: 'Only 2 seats are left in this departure.',
      instance: '/api/auth/register',
    });
  });

  it('answers 500 for a domain error whose code is not in the catalog', () => {
    const result = run(new SampleDomainError('NOT_IN_CATALOG'));

    expect(result.status).toBe(500);
    expect(result.body.detail).not.toContain('seats');
  });

  it('answers a domain exception with a pure problem document', () => {
    const result = run(
      new ConflictException({
        error: 'EMAIL_ALREADY_REGISTERED',
        message: 'That email is already registered.',
      }),
    );

    expect(result.status).toBe(409);
    expect(result.contentType).toBe('application/problem+json');
    expect(result.body).toEqual({
      type: 'https://peakpaz.example/errores/email-already-registered',
      title: 'Correo ya registrado',
      status: 409,
      detail: 'That email is already registered.',
      instance: '/api/auth/register',
    });
  });

  it('never includes the legacy fields', () => {
    const { body } = run(new NotFoundException());
    for (const legacy of [
      'code',
      'error',
      'statusCode',
      'message',
      'path',
      'timestamp',
    ]) {
      expect(body).not.toHaveProperty(legacy);
    }
  });

  it('maps a plain Nest exception to the generic type of its status', () => {
    const { body } = run(new NotFoundException('Cannot GET /x'));
    expect(body.type).toBe('https://peakpaz.example/errores/not-found');
    expect(body.detail).toBe('Cannot GET /x');
  });

  it('falls back to the generic type when the domain code is unknown', () => {
    const { body } = run(
      new BadRequestException({ error: 'NOT_IN_CATALOG', message: 'x' }),
    );
    expect(body.type).toBe('https://peakpaz.example/errores/bad-request');
  });

  it('adds the errors extension only for validation failures', () => {
    const result = run(
      new ValidationFailedException([
        {
          property: 'email',
          constraints: { isEmail: 'email must be an email' },
          children: [],
        },
        {
          property: 'address',
          children: [
            {
              property: 'city',
              constraints: { isNotEmpty: 'city should not be empty' },
              children: [],
            },
          ],
        },
      ]),
    );

    expect(result.status).toBe(400);
    expect(result.body.type).toBe(
      'https://peakpaz.example/errores/validation-failed',
    );
    expect(result.body.errors).toEqual([
      { field: 'email', messages: ['email must be an email'] },
      { field: 'address.city', messages: ['city should not be empty'] },
    ]);
  });

  it('hides internal details of server errors', () => {
    const events = { serverError: vi.fn() };
    const result = run(new Error('password=hunter2 at db.internal'), events);

    expect(result.status).toBe(500);
    expect(JSON.stringify(result.body)).not.toContain('hunter2');
    expect(result.body.type).toBe(
      'https://peakpaz.example/errores/internal-server-error',
    );
    expect(events.serverError).toHaveBeenCalledOnce();
  });

  it('hides the message of domain server errors too', () => {
    const result = run(
      new HttpException(
        { error: 'PAYMENT_PROVIDER_ERROR', message: 'PayPal token abc123' },
        502,
      ),
    );
    expect(result.status).toBe(502);
    expect(result.body.type).toBe(
      'https://peakpaz.example/errores/payment-provider-error',
    );
    expect(JSON.stringify(result.body)).not.toContain('abc123');
  });

  it('translates database constraint violations', () => {
    const unique = new QueryFailedError('q', [], { code: '23505' } as never);
    const result = run(unique);
    expect(result.status).toBe(409);
    expect(result.body.type).toBe(
      'https://peakpaz.example/errores/already-exists',
    );
  });

  it('sends Retry-After for a locked account', () => {
    const locked = Object.assign(
      new HttpException({ error: 'ACCOUNT_LOCKED', message: 'locked' }, 423),
      { retryAfterSeconds: 900 },
    );
    const result = run(locked);
    expect(result.status).toBe(423);
    expect(result.headers['Retry-After']).toBe('900');
    expect(result.body.type).toBe(
      'https://peakpaz.example/errores/account-locked',
    );
  });

  it('sends Retry-After for a domain error that carries it', () => {
    const locked = Object.assign(new SampleDomainError('ACCOUNT_LOCKED'), {
      retryAfterSeconds: 600,
    });
    const result = run(locked);
    expect(result.status).toBe(423);
    expect(result.headers['Retry-After']).toBe('600');
  });

  it('reports 403 and 429 responses as security events', () => {
    const events = { forbidden: vi.fn(), rateLimited: vi.fn() };
    run(
      new ForbiddenException({ error: 'INSUFFICIENT_ROLE', message: 'no' }),
      events,
    );
    run(new HttpException('Too Many Requests', 429), events);

    expect(events.forbidden).toHaveBeenCalledWith(
      expect.objectContaining({
        ip: '203.0.113.7',
        path: '/api/auth/register',
      }),
      'INSUFFICIENT_ROLE',
    );
    expect(events.rateLimited).toHaveBeenCalledOnce();
  });
});
