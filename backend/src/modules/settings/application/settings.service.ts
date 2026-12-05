import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import type {
  PlatformSettingKey,
  PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import type { Setting } from '../domain/setting.js';
import type { SettingKey } from '../domain/setting-keys.js';
import { SettingNotFoundError } from '../domain/settings.errors.js';
import {
  SETTING_REPOSITORY,
  type SettingRepository,
} from './ports/setting.repository.js';

const CACHE_MS = 60_000;

@Injectable()
export class SettingsService implements PlatformSettings {
  private cache: { expiresAt: number; values: Map<string, string> } | null =
    null;

  constructor(
    @Inject(SETTING_REPOSITORY) private readonly settings: SettingRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async getNumber(key: SettingKey | PlatformSettingKey): Promise<number> {
    const values = await this.load();
    const value = Number(values.get(key));
    if (!Number.isFinite(value)) {
      throw new Error(`Setting ${key} is missing or not a number.`);
    }
    return value;
  }

  list(): Promise<Setting[]> {
    return this.settings.findAll();
  }

  async update(key: string, value: number): Promise<Setting> {
    const setting = await this.settings.findByKey(key);
    if (!setting) throw new SettingNotFoundError();
    setting.value = String(value);
    const saved = await this.settings.save(setting);
    this.cache = null;
    return saved;
  }

  private async load(): Promise<Map<string, string>> {
    const now = this.clock.now().getTime();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.values;
    }
    const settings = await this.settings.findAll();
    const values = new Map(
      settings.map((setting) => [setting.key, setting.value]),
    );
    this.cache = { expiresAt: now + CACHE_MS, values };
    return values;
  }
}
