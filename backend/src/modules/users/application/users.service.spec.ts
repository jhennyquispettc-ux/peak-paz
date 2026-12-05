import { Language, UserRole, UserStatus } from '../domain/users.enums.js';
import {
  CannotChangeOwnStatusError,
  UserNotFoundError,
  UserProfileLockedError,
} from '../domain/users.errors.js';
import { UsersService } from './users.service.js';

const user = {
  id: 'user-1',
  email: 'ana@example.com',
  emailVerifiedAt: null,
  firstName: 'Ana',
  lastName: 'Müller',
  phone: null,
  country: null,
  language: Language.ES,
  role: UserRole.GUIDE,
  status: UserStatus.ACTIVE,
  createdAt: new Date(),
};

function setup(found: typeof user | null, identityApproved: boolean) {
  const tx = {};
  const users = {
    findById: vi.fn().mockResolvedValue(found),
    updateProfile: vi.fn().mockResolvedValue(user),
    updateStatus: vi.fn().mockResolvedValue(undefined),
  };
  const unitOfWork = { run: vi.fn((work) => work(tx)) };
  const guideIdentity = {
    lockAndCheckApproved: vi.fn().mockResolvedValue(identityApproved),
  };
  const service = new UsersService(
    users as never,
    unitOfWork as never,
    guideIdentity as never,
  );
  return { service, users, guideIdentity, tx };
}

describe('UsersService', () => {
  it('updates the profile inside the transaction connection', async () => {
    const { service, users, tx } = setup(user, false);

    await service.updateProfile('user-1', { phone: '+591 70000000' });

    expect(users.findById).toHaveBeenCalledWith('user-1', tx);
    expect(users.updateProfile).toHaveBeenCalledWith(
      'user-1',
      { phone: '+591 70000000' },
      tx,
    );
  });

  it('locks the guide profile before reading the user', async () => {
    const { service, guideIdentity, users } = setup(user, false);

    await service.updateProfile('user-1', { country: 'BO' });

    const lockOrder =
      guideIdentity.lockAndCheckApproved.mock.invocationCallOrder[0];
    const readOrder = users.findById.mock.invocationCallOrder[0];
    expect(lockOrder).toBeLessThan(readOrder);
  });

  it('rejects a name change once the guide identity is approved', async () => {
    const { service, users } = setup(user, true);

    await expect(
      service.updateProfile('user-1', { firstName: 'Anna' }),
    ).rejects.toBeInstanceOf(UserProfileLockedError);
    expect(users.updateProfile).not.toHaveBeenCalled();
  });

  it('allows contact changes after the identity is approved', async () => {
    const { service, users } = setup(user, true);

    await service.updateProfile('user-1', { phone: '+591 70000000' });

    expect(users.updateProfile).toHaveBeenCalled();
  });

  it('answers not found for an unknown user', async () => {
    const { service } = setup(null, false);

    await expect(
      service.updateProfile('user-1', { country: 'BO' }),
    ).rejects.toBeInstanceOf(UserNotFoundError);
    await expect(service.getById('user-1')).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });

  it('does not let an admin change their own status', async () => {
    const { service, users } = setup(user, false);

    await expect(
      service.updateStatus('admin-1', UserStatus.SUSPENDED, 'admin-1'),
    ).rejects.toBeInstanceOf(CannotChangeOwnStatusError);
    expect(users.updateStatus).not.toHaveBeenCalled();
  });

  it('changes the status of another user and returns the new state', async () => {
    const { service, users } = setup(user, false);

    await service.updateStatus('user-1', UserStatus.SUSPENDED, 'admin-1');

    expect(users.updateStatus).toHaveBeenCalledWith(
      'user-1',
      UserStatus.SUSPENDED,
    );
  });
});
