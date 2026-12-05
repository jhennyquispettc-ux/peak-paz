import type { Setting } from '../domain/setting.js';
import { SettingNotFoundError } from '../domain/settings.errors.js';
import type { SettingRepository } from './ports/setting.repository.js';
import { SettingsService } from './settings.service.js';

function build(initial: Setting[]) {
  const stored = new Map(initial.map((setting) => [setting.key, setting]));
  let now = new Date('2026-12-05T12:00:00Z');
  const findAll = vi.fn(async () => [...stored.values()]);
  const repository: SettingRepository = {
    findAll,
    findByKey: async (key) => {
      const found = stored.get(key);
      return found ? { ...found } : null;
    },
    save: async (setting) => {
      stored.set(setting.key, setting);
      return setting;
    },
  };
  const service = new SettingsService(repository, { now: () => now });
  return {
    service,
    findAll,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

const commission: Setting = {
  key: 'COMMISSION_RATE',
  value: '10',
  description: 'Comisión',
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};

describe('SettingsService', () => {
  it('reads a number and caches the values for a minute', async () => {
    const { service, findAll, advance } = build([commission]);

    expect(await service.getNumber('COMMISSION_RATE')).toBe(10);
    expect(await service.getNumber('COMMISSION_RATE')).toBe(10);
    expect(findAll).toHaveBeenCalledTimes(1);

    advance(61_000);
    await service.getNumber('COMMISSION_RATE');
    expect(findAll).toHaveBeenCalledTimes(2);
  });

  it('fails when the setting is missing or not a number', async () => {
    const { service } = build([{ ...commission, value: 'abc' }]);

    await expect(service.getNumber('COMMISSION_RATE')).rejects.toThrow(
      'Setting COMMISSION_RATE is missing or not a number.',
    );
    await expect(service.getNumber('BOB_PER_USD')).rejects.toThrow(
      'Setting BOB_PER_USD is missing or not a number.',
    );
  });

  it('updates a value and drops the cache', async () => {
    const { service } = build([commission]);
    await service.getNumber('COMMISSION_RATE');

    const saved = await service.update('COMMISSION_RATE', 12.5);

    expect(saved.value).toBe('12.5');
    expect(await service.getNumber('COMMISSION_RATE')).toBe(12.5);
  });

  it('rejects an update of an unknown key', async () => {
    const { service } = build([commission]);
    await expect(service.update('UNKNOWN', 1)).rejects.toThrow(
      SettingNotFoundError,
    );
  });

  it('lists the settings', async () => {
    const { service } = build([commission]);
    expect(await service.list()).toEqual([commission]);
  });
});
