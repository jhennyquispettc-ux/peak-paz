import { Injectable } from '@nestjs/common';
import { AbuseAlert, AbuseDetector } from './abuse-detector.js';
import { ErrorReporter } from './error-reporter.js';
import { maskEmail } from './mask-email.js';
import { StructuredLogger } from './structured-logger.js';

export interface RequestContext {
  ip: string;
  method: string;
  path: string;
  userId?: string;
}

@Injectable()
export class SecurityEvents {
  private readonly detector: AbuseDetector;

  constructor(
    private readonly logger: StructuredLogger,
    private readonly reporter: ErrorReporter,
  ) {
    this.detector = new AbuseDetector((alert) => this.raise(alert));
  }

  loginFailed(email: string, ip: string): void {
    this.logger.write('warn', 'login_failed', {
      email: maskEmail(email),
      ip,
    });
    this.detector.recordFailedLogin(ip);
  }

  accountLocked(email: string, ip: string, lockedUntil: Date): void {
    this.logger.write('warn', 'account_locked', {
      email: maskEmail(email),
      ip,
      lockedUntil: lockedUntil.toISOString(),
    });
  }

  rateLimited(context: RequestContext): void {
    this.logger.write('warn', 'rate_limited', { ...context });
    this.detector.recordRateLimited();
  }

  forbidden(context: RequestContext, code: string): void {
    this.logger.write('warn', 'forbidden', { ...context, code });
  }

  serverError(exception: unknown, context: RequestContext): void {
    this.reporter.captureException(exception, { ...context });
  }

  private raise(alert: AbuseAlert): void {
    const message =
      alert.kind === 'failed_logins_by_ip'
        ? `Possible credential attack from ${alert.ip}`
        : 'Unusual volume of rate limited responses';
    this.logger.write('error', 'abuse_alert', { ...alert });
    this.reporter.captureWarning(message, { ...alert });
  }
}
