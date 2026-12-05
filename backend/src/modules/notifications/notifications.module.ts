import { Global, Module } from '@nestjs/common';
import { FileMailTransport, MailModule, SmtpTransport } from '@nestjs/mail';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NOTIFICATIONS } from '../../common/application/ports/notifications.port.js';
import { AppConfig } from '../../config/app.config.js';
import { UsersModule } from '../users/users.module.js';
import { NotificationDeliveryService } from './application/notification-delivery.service.js';
import { NotificationsService } from './application/notifications.service.js';
import { EMAIL_QUEUE } from './application/ports/email-queue.port.js';
import { EMAIL_SENDER } from './application/ports/email-sender.port.js';
import { NOTIFICATION_REPOSITORY } from './application/ports/notification.repository.js';
import { RECIPIENT_DIRECTORY } from './application/ports/recipient-directory.port.js';
import { RecipientDirectoryAdapter } from './infrastructure/adapters/recipient-directory.adapter.js';
import { NotificationsController } from './infrastructure/http/notifications.controller.js';
import { MailerEmailSender } from './infrastructure/mail/mailer-email-sender.js';
import { NotificationEmailConsumer } from './infrastructure/messaging/notification-email.consumer.js';
import { OutboxEmailQueue } from './infrastructure/messaging/outbox-email-queue.js';
import { Notification } from './infrastructure/persistence/notification.entity.js';
import { TypeOrmNotificationRepository } from './infrastructure/persistence/typeorm-notification.repository.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Notification]),
    UsersModule,
    MailModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        from: config.mail.from,
        transport:
          config.mail.transport === 'file'
            ? new FileMailTransport({ directory: config.mail.directory })
            : new SmtpTransport({
                url: config.mail.smtpUrl,
                startTls: config.isProduction ? 'required' : 'opportunistic',
              }),
      }),
    }),
  ],
  controllers: [NotificationsController],
  providers: [
    {
      provide: NOTIFICATION_REPOSITORY,
      useClass: TypeOrmNotificationRepository,
    },
    { provide: RECIPIENT_DIRECTORY, useClass: RecipientDirectoryAdapter },
    { provide: EMAIL_QUEUE, useClass: OutboxEmailQueue },
    { provide: EMAIL_SENDER, useClass: MailerEmailSender },
    NotificationsService,
    { provide: NOTIFICATIONS, useExisting: NotificationsService },
    NotificationDeliveryService,
    NotificationEmailConsumer,
  ],
  exports: [NotificationsService, NOTIFICATIONS],
})
export class NotificationsModule {}
