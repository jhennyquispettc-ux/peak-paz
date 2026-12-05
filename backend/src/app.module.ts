import { PlatformAdaptersModule } from './common/infrastructure/platform-adapters.module.js';
import { SecurityModule } from './common/security/security.module.js';
import { VerificationModule } from './modules/verification/verification.module.js';
import { MessagingModule } from './modules/messaging/messaging.module.js';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { StorageModule } from './storage/storage.module.js';
import { AgenciesModule } from './modules/agencies/agencies.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { StrikesModule } from './modules/strikes/strikes.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { GroupDeparturesModule } from './modules/group-departures/group-departures.module.js';
import { GuidesModule } from './modules/guides/guides.module.js';
import { RoutesModule } from './modules/routes/routes.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    AppConfigModule,
    SecurityModule,
    PlatformAdaptersModule,
    DatabaseModule,
    VerificationModule,
    MessagingModule,
    StorageModule,
    ScheduleModule.forRoot(),
    HealthModule,
    UsersModule,
    AuthModule,
    RoutesModule,
    GuidesModule,
    AgenciesModule,
    SettingsModule,
    BookingsModule,
    GroupDeparturesModule,
    PaymentsModule,
    StrikesModule,
    ReviewsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
