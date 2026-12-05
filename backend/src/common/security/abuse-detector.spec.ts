import { AbuseAlert, AbuseDetector } from './abuse-detector.js';

const MINUTE = 60 * 1000;

describe('AbuseDetector', () => {
  let alerts: AbuseAlert[];
  let detector: AbuseDetector;

  beforeEach(() => {
    alerts = [];
    detector = new AbuseDetector((alert) => alerts.push(alert));
  });

  it('does not alert below 20 failed logins from one address', () => {
    for (let i = 0; i < 19; i++)
      detector.recordFailedLogin('1.1.1.1', i * 1000);
    expect(alerts).toEqual([]);
  });

  it('alerts once when one address reaches 20 failed logins in 5 minutes', () => {
    for (let i = 0; i < 40; i++)
      detector.recordFailedLogin('1.1.1.1', i * 1000);
    expect(alerts).toEqual([
      {
        kind: 'failed_logins_by_ip',
        count: 20,
        windowMs: 5 * MINUTE,
        ip: '1.1.1.1',
      },
    ]);
  });

  it('counts each address separately', () => {
    for (let i = 0; i < 15; i++) {
      detector.recordFailedLogin('1.1.1.1', i * 1000);
      detector.recordFailedLogin('2.2.2.2', i * 1000);
    }
    expect(alerts).toEqual([]);
  });

  it('ignores failures older than the window', () => {
    for (let i = 0; i < 19; i++)
      detector.recordFailedLogin('1.1.1.1', i * 1000);
    detector.recordFailedLogin('1.1.1.1', 6 * MINUTE);
    expect(alerts).toEqual([]);
  });

  it('alerts again after the window passes', () => {
    for (let i = 0; i < 20; i++)
      detector.recordFailedLogin('1.1.1.1', i * 1000);
    const later = 10 * MINUTE;
    for (let i = 0; i < 20; i++) {
      detector.recordFailedLogin('1.1.1.1', later + i * 1000);
    }
    expect(alerts).toHaveLength(2);
  });

  it('alerts once when the system reaches 50 rate limited responses', () => {
    for (let i = 0; i < 49; i++) detector.recordRateLimited(i * 1000);
    expect(alerts).toEqual([]);
    detector.recordRateLimited(49 * 1000);
    for (let i = 50; i < 80; i++) detector.recordRateLimited(i * 1000);
    expect(alerts).toEqual([
      { kind: 'rate_limited_responses', count: 50, windowMs: 5 * MINUTE },
    ]);
  });

  it('does not alert for rate limits spread over more than 5 minutes', () => {
    for (let i = 0; i < 100; i++) detector.recordRateLimited(i * 10 * 1000);
    expect(alerts).toEqual([]);
  });
});
