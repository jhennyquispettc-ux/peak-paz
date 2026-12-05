import type { SecurityEvents } from '../../../common/security/security-events.service.js';
import { UserStatus } from '../../users/users.enums.js';
import {
  AccountLockedException,
  InvalidCredentialsException,
  UserSuspendedException,
} from '../exceptions/auth.exceptions.js';
import { AuthService } from './auth.service.js';

const IP = '203.0.113.7';

function setup(user: Record<string, unknown> | null, passwordMatches: boolean) {
  const users = {
    findByEmailWithPassword: vi.fn().mockResolvedValue(user),
    recordFailedLogin: vi.fn().mockResolvedValue(null),
    clearLoginFailures: vi.fn().mockResolvedValue(undefined),
  };
  const passwords = {
    hash: vi.fn().mockResolvedValue('dummy'),
    verify: vi.fn().mockResolvedValue(passwordMatches),
  };
  const events = { loginFailed: vi.fn(), accountLocked: vi.fn() };
  const jwt = { signAsync: vi.fn().mockResolvedValue('token') };
  const config = { jwt: { expiresIn: '8h' } };
  const service = new AuthService(
    {} as never,
    users as never,
    passwords as never,
    jwt as never,
    config as never,
    {} as never,
    {} as never,
    {} as never,
    events as unknown as SecurityEvents,
  );
  return { service, users, passwords, events };
}

const activeUser = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'ana@example.com',
  passwordHash: 'hash',
  role: 'TOURIST',
  status: UserStatus.ACTIVE,
  failedLoginCount: 0,
  lockedUntil: null,
  ...overrides,
});

describe('AuthService login lockout', () => {
  it('counts a wrong password and answers invalid credentials', async () => {
    const { service, users, events } = setup(activeUser(), false);

    await expect(
      service.login({ email: 'ana@example.com', password: 'x' }, IP),
    ).rejects.toBeInstanceOf(InvalidCredentialsException);

    expect(users.recordFailedLogin).toHaveBeenCalledWith(
      'user-1',
      5,
      15 * 60 * 1000,
    );
    expect(events.loginFailed).toHaveBeenCalledWith('ana@example.com', IP);
    expect(events.accountLocked).not.toHaveBeenCalled();
  });

  it('locks the account when the repository reports a lock', async () => {
    const { service, users, events } = setup(activeUser(), false);
    const lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
    users.recordFailedLogin.mockResolvedValue(lockedUntil);

    const failure = await service
      .login({ email: 'ana@example.com', password: 'x' }, IP)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(AccountLockedException);
    expect(
      (failure as AccountLockedException).retryAfterSeconds,
    ).toBeGreaterThan(14 * 60);
    expect(events.accountLocked).toHaveBeenCalledWith(
      'ana@example.com',
      IP,
      lockedUntil,
    );
  });

  it('rejects a locked account even with the right password', async () => {
    const { service, passwords, users } = setup(
      activeUser({ lockedUntil: new Date(Date.now() + 60_000) }),
      true,
    );

    await expect(
      service.login({ email: 'ana@example.com', password: 'right' }, IP),
    ).rejects.toBeInstanceOf(AccountLockedException);

    expect(passwords.verify).not.toHaveBeenCalled();
    expect(users.clearLoginFailures).not.toHaveBeenCalled();
  });

  it('lets the user in once the lock has expired and resets the counter', async () => {
    const { service, users } = setup(
      activeUser({ lockedUntil: new Date(Date.now() - 1000) }),
      true,
    );

    const session = await service.login(
      { email: 'ana@example.com', password: 'right' },
      IP,
    );

    expect(session.accessToken).toBe('token');
    expect(users.clearLoginFailures).toHaveBeenCalledWith('user-1');
  });

  it('resets the counter after a successful login', async () => {
    const { service, users } = setup(activeUser({ failedLoginCount: 3 }), true);
    await service.login({ email: 'ana@example.com', password: 'right' }, IP);
    expect(users.clearLoginFailures).toHaveBeenCalledWith('user-1');
  });

  it('does not touch the counter when nothing failed before', async () => {
    const { service, users } = setup(activeUser(), true);
    await service.login({ email: 'ana@example.com', password: 'right' }, IP);
    expect(users.clearLoginFailures).not.toHaveBeenCalled();
  });

  it('does not count failures for an unknown email but still logs them', async () => {
    const { service, users, events } = setup(null, false);

    await expect(
      service.login({ email: 'ghost@example.com', password: 'x' }, IP),
    ).rejects.toBeInstanceOf(InvalidCredentialsException);

    expect(users.recordFailedLogin).not.toHaveBeenCalled();
    expect(events.loginFailed).toHaveBeenCalledWith('ghost@example.com', IP);
  });

  it('still reports a suspended account after a correct password', async () => {
    const { service } = setup(
      activeUser({ status: UserStatus.SUSPENDED }),
      true,
    );
    await expect(
      service.login({ email: 'ana@example.com', password: 'right' }, IP),
    ).rejects.toBeInstanceOf(UserSuspendedException);
  });
});
