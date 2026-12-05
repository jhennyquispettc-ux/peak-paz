import { Injectable } from '@nestjs/common';
import type {
  PlatformSettingKey,
  PlatformSettings,
} from '../application/ports/platform-settings.port.js';
import { SettingsService } from '../../modules/settings/services/settings.service.js';
import { SettingKey } from '../../modules/settings/setting-keys.js';

@Injectable()
export class SettingsAdapter implements PlatformSettings {
  constructor(private readonly settings: SettingsService) {}

  getNumber(key: PlatformSettingKey): Promise<number> {
    return this.settings.getNumber(SettingKey[key]);
  }
}
