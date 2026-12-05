import { Global, Module } from '@nestjs/common';
import { SettingsModule } from '../../modules/settings/settings.module.js';
import { APP_LOGGER } from '../application/ports/app-logger.port.js';
import { CLOCK } from '../application/ports/clock.port.js';
import { NOTIFICATIONS } from '../application/ports/notifications.port.js';
import { PLATFORM_SETTINGS } from '../application/ports/platform-settings.port.js';
import { UNIT_OF_WORK } from '../application/unit-of-work.js';
import { NestAppLogger } from './nest-app-logger.js';
import { NotificationsAdapter } from './notifications-adapter.js';
import { SettingsAdapter } from './settings-adapter.js';
import { SystemClock } from './system-clock.js';
import { TypeOrmUnitOfWork } from './typeorm-unit-of-work.js';

@Global()
@Module({
  imports: [SettingsModule],
  providers: [
    { provide: UNIT_OF_WORK, useClass: TypeOrmUnitOfWork },
    { provide: CLOCK, useClass: SystemClock },
    { provide: APP_LOGGER, useClass: NestAppLogger },
    { provide: PLATFORM_SETTINGS, useClass: SettingsAdapter },
    { provide: NOTIFICATIONS, useClass: NotificationsAdapter },
  ],
  exports: [UNIT_OF_WORK, CLOCK, APP_LOGGER, PLATFORM_SETTINGS, NOTIFICATIONS],
})
export class PlatformAdaptersModule {}
