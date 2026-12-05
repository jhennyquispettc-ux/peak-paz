import { Injectable } from '@nestjs/common';
import { SecurityEvents } from '../../../../common/security/security-events.service.js';
import type { AuthSecurityEvents } from '../../application/ports/auth-security-events.port.js';

@Injectable()
export class SecurityEventsAdapter implements AuthSecurityEvents {
  constructor(private readonly events: SecurityEvents) {}

  loginFailed(email: string, ip: string): void {
    this.events.loginFailed(email, ip);
  }

  accountLocked(email: string, ip: string, lockedUntil: Date): void {
    this.events.accountLocked(email, ip, lockedUntil);
  }
}
