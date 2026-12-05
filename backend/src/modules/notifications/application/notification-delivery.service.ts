import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import { NotificationStatus } from '../domain/notifications.enums.js';
import { EMAIL_SENDER, type EmailSender } from './ports/email-sender.port.js';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from './ports/notification.repository.js';

@Injectable()
export class NotificationDeliveryService {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async deliver(
    notificationId: string,
    idempotencyKey: string,
    signal: AbortSignal,
  ): Promise<void> {
    const notification =
      await this.notifications.findPendingEmail(notificationId);
    if (!notification || notification.status === NotificationStatus.SENT) {
      return;
    }
    try {
      await this.sender.send({
        to: {
          address: notification.recipient.email,
          name: notification.recipient.firstName,
        },
        subject: notification.subject,
        body: notification.body,
        link: notification.link,
        idempotencyKey,
        signal,
      });
    } catch (error) {
      await this.notifications.markFailed(
        notification.id,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
    await this.notifications.markSent(notification.id, this.clock.now());
  }
}
