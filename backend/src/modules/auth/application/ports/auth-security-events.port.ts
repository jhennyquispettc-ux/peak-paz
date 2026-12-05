export interface AuthSecurityEvents {
  loginFailed(email: string, ip: string): void;
  accountLocked(email: string, ip: string, lockedUntil: Date): void;
}

export const AUTH_SECURITY_EVENTS = Symbol('AUTH_SECURITY_EVENTS');
