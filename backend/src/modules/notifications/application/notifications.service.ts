import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import type {
  NotificationData,
  NotificationKind,
  Notifications,
} from '../../../common/application/ports/notifications.port.js';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import type { Notification } from '../domain/notification.js';
import { NotificationType } from '../domain/notifications.enums.js';
import { NotificationNotFoundError } from '../domain/notifications.errors.js';
import { renderNotification } from '../domain/templates.js';
import { EMAIL_QUEUE, type EmailQueue } from './ports/email-queue.port.js';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from './ports/notification.repository.js';
import {
  RECIPIENT_DIRECTORY,
  type RecipientDirectory,
} from './ports/recipient-directory.port.js';

export interface NotificationInbox {
  notifications: Page<Notification>;
  unread: number;
}

@Injectable()
export class NotificationsService implements Notifications {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    @Inject(RECIPIENT_DIRECTORY)
    private readonly recipients: RecipientDirectory,
    @Inject(EMAIL_QUEUE) private readonly emails: EmailQueue,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async notify(
    tx: TransactionContext,
    userId: string | null | undefined,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void> {
    if (!userId) return;
    const recipient = await this.recipients.findRecipient(userId, tx);
    if (!recipient) return;
    const type = NotificationType[kind];
    const rendered = renderNotification(type, recipient.language, data);
    const notification = await this.notifications.create(
      { userId, type, ...rendered },
      tx,
    );
    await this.emails.enqueue(tx, notification.id);
  }

  async notifyAdmins(
    tx: TransactionContext,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void> {
    for (const adminId of await this.recipients.findActiveAdminIds(tx)) {
      await this.notify(tx, adminId, kind, data);
    }
  }

  async listMine(
    userId: string,
    skip: number,
    take: number,
    unreadOnly: boolean,
  ): Promise<NotificationInbox> {
    return {
      notifications: await this.notifications.findPage(
        userId,
        skip,
        take,
        unreadOnly,
      ),
      unread: await this.notifications.countUnread(userId),
    };
  }

  async markRead(userId: string, id: string): Promise<void> {
    const found = await this.notifications.markRead(
      userId,
      id,
      this.clock.now(),
    );
    if (!found) throw new NotificationNotFoundError();
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    return {
      updated: await this.notifications.markAllRead(userId, this.clock.now()),
    };
  }
}
