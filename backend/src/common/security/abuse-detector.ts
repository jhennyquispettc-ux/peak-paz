export type AbuseAlertKind = 'failed_logins_by_ip' | 'rate_limited_responses';

export interface AbuseAlert {
  kind: AbuseAlertKind;
  count: number;
  windowMs: number;
  ip?: string;
}

export interface AbuseDetectorOptions {
  windowMs: number;
  failedLoginThreshold: number;
  rateLimitThreshold: number;
}

export const DEFAULT_ABUSE_OPTIONS: AbuseDetectorOptions = {
  windowMs: 5 * 60 * 1000,
  failedLoginThreshold: 20,
  rateLimitThreshold: 50,
};

const SWEEP_SIZE = 1000;

interface Window {
  hits: number[];
  alertedAt: number | null;
}

export class AbuseDetector {
  private readonly failedLogins = new Map<string, Window>();
  private readonly rateLimited: Window = { hits: [], alertedAt: null };

  constructor(
    private readonly onAlert: (alert: AbuseAlert) => void,
    private readonly options: AbuseDetectorOptions = DEFAULT_ABUSE_OPTIONS,
  ) {}

  recordFailedLogin(ip: string, now: number = Date.now()): void {
    if (this.failedLogins.size > SWEEP_SIZE) this.sweep(now);
    const window = this.failedLogins.get(ip) ?? { hits: [], alertedAt: null };
    this.failedLogins.set(ip, window);
    const count = this.register(window, now, this.options.failedLoginThreshold);
    if (count !== null) {
      this.onAlert({
        kind: 'failed_logins_by_ip',
        count,
        windowMs: this.options.windowMs,
        ip,
      });
    }
  }

  recordRateLimited(now: number = Date.now()): void {
    const count = this.register(
      this.rateLimited,
      now,
      this.options.rateLimitThreshold,
    );
    if (count !== null) {
      this.onAlert({
        kind: 'rate_limited_responses',
        count,
        windowMs: this.options.windowMs,
      });
    }
  }

  private register(
    window: Window,
    now: number,
    threshold: number,
  ): number | null {
    const since = now - this.options.windowMs;
    window.hits = window.hits.filter((hit) => hit > since);
    window.hits.push(now);
    const alertIsFresh = window.alertedAt !== null && window.alertedAt > since;
    if (window.hits.length < threshold || alertIsFresh) return null;
    window.alertedAt = now;
    return window.hits.length;
  }

  private sweep(now: number): void {
    const since = now - this.options.windowMs;
    for (const [ip, window] of this.failedLogins) {
      const lastHit = window.hits.at(-1) ?? 0;
      if (lastHit <= since) this.failedLogins.delete(ip);
    }
  }
}
