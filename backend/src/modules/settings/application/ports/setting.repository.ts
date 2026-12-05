import type { Setting } from '../../domain/setting.js';

export interface SettingRepository {
  findAll(): Promise<Setting[]>;
  findByKey(key: string): Promise<Setting | null>;
  save(setting: Setting): Promise<Setting>;
}

export const SETTING_REPOSITORY = Symbol('SETTING_REPOSITORY');
