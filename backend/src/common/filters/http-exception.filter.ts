import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { DomainError } from '../domain/domain-error.js';
import type { ProblemFieldErrorDto } from '../dto/problem-details.dto.js';
import {
  findProblemByCode,
  genericProblemForStatus,
  problemTypeUrl,
} from '../problems/problem-catalog.js';
import type { SecurityEvents } from '../security/security-events.service.js';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';

const PROBLEM_CONTENT_TYPE = 'application/problem+json';
const INTERNAL_DETAIL = 'Ocurrió un error interno. Intente de nuevo más tarde.';
const DOMAIN_CODE = /^[A-Z][A-Z0-9_]+$/;

interface ResolvedError {
  status: number;
  code: string;
  detail: string;
  errors?: ProblemFieldErrorDto[];
  retryAfterSeconds?: number;
}

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: ProblemFieldErrorDto[];
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(
    private readonly publicWebUrl: string,
    private readonly events?: SecurityEvents,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const resolved = this.resolve(exception);
    const instance = request.originalUrl.split('?')[0];

    this.report(exception, resolved, request, instance);

    const problem = findProblemByCode(resolved.code);
    const isServerError = resolved.status >= HttpStatus.INTERNAL_SERVER_ERROR;
    const body: ProblemBody = {
      type: problemTypeUrl(
        this.publicWebUrl,
        (problem ?? genericProblemForStatus(resolved.status)).slug,
      ),
      title: (problem ?? genericProblemForStatus(resolved.status)).titleEs,
      status: resolved.status,
      detail: isServerError ? INTERNAL_DETAIL : resolved.detail,
      instance,
    };
    if (resolved.errors) body.errors = resolved.errors;

    if (resolved.retryAfterSeconds !== undefined) {
      response.setHeader('Retry-After', String(resolved.retryAfterSeconds));
    }
    response.status(resolved.status).type(PROBLEM_CONTENT_TYPE).json(body);
  }

  private report(
    exception: unknown,
    resolved: ResolvedError,
    request: Request,
    instance: string,
  ): void {
    const requestContext = {
      ip: request.ip ?? 'unknown',
      method: request.method,
      path: instance,
      userId: (request as Request & { user?: { id?: string } }).user?.id,
    };

    if (resolved.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${request.method}] ${instance} -> ${resolved.status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
      this.events?.serverError(exception, requestContext);
    } else if (resolved.status === HttpStatus.TOO_MANY_REQUESTS) {
      this.events?.rateLimited(requestContext);
    } else if (resolved.status === HttpStatus.FORBIDDEN) {
      this.events?.forbidden(requestContext, resolved.code);
    }
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    if (exception instanceof DomainError) {
      return this.fromDomainError(exception);
    }
    if (exception instanceof QueryFailedError) {
      const resolved = this.fromDatabaseError(exception);
      if (resolved) return resolved;
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      detail: INTERNAL_DETAIL,
    };
  }

  private fromHttpException(exception: HttpException): ResolvedError {
    const status = exception.getStatus();
    const body = exception.getResponse();
    const generic = genericProblemForStatus(status);
    const retryAfterSeconds = (
      exception as HttpException & { retryAfterSeconds?: number }
    ).retryAfterSeconds;

    if (typeof body === 'string') {
      return { status, code: generic.code, detail: body, retryAfterSeconds };
    }

    const { message, error, errors } = body as {
      message?: string | string[];
      error?: string;
      errors?: ProblemFieldErrorDto[];
    };
    const isKnownDomainCode =
      typeof error === 'string' &&
      DOMAIN_CODE.test(error) &&
      findProblemByCode(error) !== undefined;
    const detail = Array.isArray(message)
      ? message.join('. ')
      : (message ?? exception.message);

    return {
      status,
      code: isKnownDomainCode ? error : generic.code,
      detail,
      errors,
      retryAfterSeconds,
    };
  }

  private fromDomainError(exception: DomainError): ResolvedError {
    const problem = findProblemByCode(exception.code);
    return {
      status:
        exception.status ?? problem?.status ?? HttpStatus.INTERNAL_SERVER_ERROR,
      code: problem ? exception.code : 'INTERNAL_SERVER_ERROR',
      detail: exception.message,
      retryAfterSeconds: (
        exception as DomainError & { retryAfterSeconds?: number }
      ).retryAfterSeconds,
    };
  }

  private fromDatabaseError(exception: QueryFailedError): ResolvedError | null {
    const code = (exception.driverError as { code?: string } | undefined)?.code;

    switch (code) {
      case PG_UNIQUE_VIOLATION:
        return {
          status: HttpStatus.CONFLICT,
          code: 'ALREADY_EXISTS',
          detail: 'A record with that value already exists.',
        };
      case PG_FOREIGN_KEY_VIOLATION:
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'INVALID_REFERENCE',
          detail: 'One of the referenced records does not exist.',
        };
      case PG_CHECK_VIOLATION:
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'BUSINESS_RULE_VIOLATION',
          detail: 'The data breaks one of the model rules.',
        };
      default:
        return null;
    }
  }
}
