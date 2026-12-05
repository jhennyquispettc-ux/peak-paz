import { Injectable } from '@nestjs/common';
import { OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { NotificationDeliveryService } from '../../application/notification-delivery.service.js';
import { NOTIFICATION_EMAIL_TOPIC } from '../../application/ports/email-queue.port.js';

@Injectable()
export class NotificationEmailConsumer {
  constructor(private readonly delivery: NotificationDeliveryService) {}

  @OnOutboxMessage(NOTIFICATION_EMAIL_TOPIC, {
    consumer: 'notification-email-sender',
  })
  deliver(
    payload: { notificationId: string },
    context: OutboxHandlerContext,
  ): Promise<void> {
    return this.delivery.deliver(
      payload.notificationId,
      context.message.id,
      context.signal,
    );
  }
}
