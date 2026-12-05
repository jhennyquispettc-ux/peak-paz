import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PLATFORM_SETTINGS } from '../../common/application/ports/platform-settings.port.js';
import { SETTING_REPOSITORY } from './application/ports/setting.repository.js';
import { SettingsService } from './application/settings.service.js';
import { AdminSettingsController } from './infrastructure/http/admin-settings.controller.js';
import { Setting } from './infrastructure/persistence/setting.entity.js';
import { TypeOrmSettingRepository } from './infrastructure/persistence/typeorm-setting.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([Setting])],
  controllers: [AdminSettingsController],
  providers: [
    { provide: SETTING_REPOSITORY, useClass: TypeOrmSettingRepository },
    SettingsService,
    { provide: PLATFORM_SETTINGS, useExisting: SettingsService },
  ],
  exports: [SettingsService, PLATFORM_SETTINGS],
})
export class SettingsModule {}
