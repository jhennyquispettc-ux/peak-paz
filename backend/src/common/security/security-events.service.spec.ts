import { ErrorReporter } from './error-reporter.js';
import { SecurityEvents } from './security-events.service.js';
import { StructuredLogger } from './structured-logger.js';

function setup() {
  const lines: string[] = [];
  const reporter = new ErrorReporter();
  const warning = vi
    .spyOn(reporter, 'captureWarning')
    .mockImplementation(() => {});
  const exception = vi
    .spyOn(reporter, 'captureException')
    .mockImplementation(() => {});
  const events = new SecurityEvents(
    new StructuredLogger((line) => lines.push(line)),
    reporter,
  );
  return { events, lines, warning, exception };
}

describe('SecurityEvents', () => {
  it('writes one JSON line per failed login with a masked email', () => {
    const { events, lines } = setup();
    events.loginFailed('maria.lopez@example.com', '203.0.113.7');

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]);
    expect(entry).toMatchObject({
      level: 'warn',
      event: 'login_failed',
      email: 'ma***@example.com',
      ip: '203.0.113.7',
    });
    expect(lines[0]).not.toContain('maria.lopez');
    expect(lines[0]).not.toContain('\n');
  });

  it('logs account locks, rate limits and forbidden responses', () => {
    const { events, lines } = setup();
    events.accountLocked('a@example.com', '1.1.1.1', new Date(0));
    events.rateLimited({ ip: '1.1.1.1', method: 'POST', path: '/api/x' });
    events.forbidden(
      { ip: '1.1.1.1', method: 'GET', path: '/api/y', userId: 'u1' },
      'INSUFFICIENT_ROLE',
    );

    expect(lines.map((line) => JSON.parse(line).event)).toEqual([
      'account_locked',
      'rate_limited',
      'forbidden',
    ]);
    expect(JSON.parse(lines[2])).toMatchObject({ code: 'INSUFFICIENT_ROLE' });
  });

  it('logs an alert and sends one Sentry warning for 20 failed logins', () => {
    const { events, lines, warning } = setup();
    for (let i = 0; i < 30; i++) events.loginFailed('a@example.com', '9.9.9.9');

    const alerts = lines
      .map((line) => JSON.parse(line))
      .filter((entry) => entry.event === 'abuse_alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      level: 'error',
      kind: 'failed_logins_by_ip',
    });
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('sends one Sentry warning after 50 rate limited responses', () => {
    const { events, warning } = setup();
    for (let i = 0; i < 60; i++) {
      events.rateLimited({ ip: `10.0.0.${i}`, method: 'GET', path: '/api/x' });
    }
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('forwards server errors to the reporter', () => {
    const { events, exception } = setup();
    const failure = new Error('boom');
    events.serverError(failure, { ip: '1.1.1.1', method: 'GET', path: '/x' });
    expect(exception).toHaveBeenCalledWith(failure, expect.any(Object));
  });
});
