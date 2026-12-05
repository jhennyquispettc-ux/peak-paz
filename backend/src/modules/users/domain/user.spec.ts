import { changesIdentity } from './user.js';

describe('changesIdentity', () => {
  const user = { firstName: 'Ana', lastName: 'Müller' };

  it('ignores fields that were not sent', () => {
    expect(changesIdentity(user, {})).toBe(false);
  });

  it('ignores names that keep the same value', () => {
    expect(
      changesIdentity(user, { firstName: 'Ana', lastName: 'Müller' }),
    ).toBe(false);
  });

  it('detects a different first or last name', () => {
    expect(changesIdentity(user, { firstName: 'Anna' })).toBe(true);
    expect(changesIdentity(user, { lastName: 'Perez' })).toBe(true);
  });

  it('does not treat contact data as identity', () => {
    expect(
      changesIdentity(user, { phone: '+591 70000000', country: 'BO' }),
    ).toBe(false);
  });
});
