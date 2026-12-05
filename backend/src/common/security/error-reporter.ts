import * as Sentry from '@sentry/nestjs';

export class ErrorReporter {
  captureException(exception: unknown, context: Record<string, unknown>): void {
    if (!Sentry.isInitialized()) return;
    Sentry.withScope((scope) => {
      scope.setContext('request', context);
      Sentry.captureException(exception);
    });
  }

  captureWarning(message: string, context: Record<string, unknown>): void {
    if (!Sentry.isInitialized()) return;
    Sentry.withScope((scope) => {
      scope.setLevel('warning');
      scope.setContext('alert', context);
      Sentry.captureMessage(message, 'warning');
    });
  }
}
