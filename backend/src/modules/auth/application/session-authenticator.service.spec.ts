import { UserRole, UserStatus } from '../../users/domain/users.enums.js';
import {
  EmailNotVerifiedError,
  GuideNotApprovedError,
  InvalidTokenError,
  UserSuspendedError,
} from '../domain/auth.errors.js';
import { SessionAuthenticator } from './session-authenticator.service.js';

const strict = { allowUnverifiedEmail: false, requiresCurrentDocuments: false };

function setup(user: Record<string, unknown> | null, guide: unknown = null) {
  const users = { findById: vi.fn().mockResolvedValue(user) };
  const tokens = {
    verify: vi.fn().mockResolvedValue({ sub: 'user-1' }),
  };
  const guides = { findByUserId: vi.fn().mockResolvedValue(guide) };
  const service = new SessionAuthenticator(
    users as never,
    tokens as never,
    guides as never,
  );
  return { service, users, tokens, guides };
}

const account = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'ana@example.com',
  role: UserRole.TOURIST,
  status: UserStatus.ACTIVE,
  emailVerifiedAt: new Date(),
  ...overrides,
});

describe('SessionAuthenticator', () => {
  it('returns the identity of a verified tourist', async () => {
    const { service, guides } = setup(account());

    await expect(service.authenticate('token', strict)).resolves.toEqual({
      id: 'user-1',
      email: 'ana@example.com',
      role: UserRole.TOURIST,
    });
    expect(guides.findByUserId).not.toHaveBeenCalled();
  });

  it('rejects a token whose user no longer exists', async () => {
    const { service } = setup(null);

    await expect(service.authenticate('token', strict)).rejects.toBeInstanceOf(
      InvalidTokenError,
    );
  });

  it('rejects a suspended account', async () => {
    const { service } = setup(account({ status: UserStatus.SUSPENDED }));

    await expect(service.authenticate('token', strict)).rejects.toBeInstanceOf(
      UserSuspendedError,
    );
  });

  it('rejects an unverified email unless the route allows it', async () => {
    const { service } = setup(account({ emailVerifiedAt: null }));

    await expect(service.authenticate('token', strict)).rejects.toBeInstanceOf(
      EmailNotVerifiedError,
    );
    await expect(
      service.authenticate('token', { ...strict, allowUnverifiedEmail: true }),
    ).resolves.toMatchObject({ id: 'user-1' });
  });

  it('looks up the guide profile only for guides', async () => {
    const { service, guides } = setup(account({ role: UserRole.GUIDE }), null);

    await expect(service.authenticate('token', strict)).rejects.toBeInstanceOf(
      GuideNotApprovedError,
    );
    expect(guides.findByUserId).toHaveBeenCalledWith('user-1');
  });

  it('lets an approved guide through', async () => {
    const { service } = setup(account({ role: UserRole.GUIDE }), {
      approved: true,
      everApproved: true,
      documentsCurrent: true,
    });

    await expect(service.authenticate('token', strict)).resolves.toMatchObject({
      role: UserRole.GUIDE,
    });
  });
});
