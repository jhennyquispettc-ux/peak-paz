import { ApiProperty } from '@nestjs/swagger';
import type { Setting } from '../../../domain/setting.js';

export class SettingDto {
  @ApiProperty({ example: 'RESPONSE_WINDOW_MIN' })
  key: string;

  @ApiProperty({ example: '120' })
  value: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  updatedAt: Date;

  static fromDomain(setting: Setting): SettingDto {
    return {
      key: setting.key,
      value: setting.value,
      description: setting.description,
      updatedAt: setting.updatedAt,
    };
  }
}
