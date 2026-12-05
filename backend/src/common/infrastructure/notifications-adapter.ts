import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type {
  NotificationData,
  NotificationKind,
  Notifications,
} from '../application/ports/notifications.port.js';
import type { TransactionContext } from '../application/unit-of-work.js';
import { NotificationType } from '../../modules/notifications/notifications.enums.js';
import { NotificationsService } from '../../modules/notifications/services/notifications.service.js';

@Injectable()
export class NotificationsAdapter implements Notifications {
  constructor(private readonly notifications: NotificationsService) {}

  notify(
    tx: TransactionContext,
    userId: string | null | undefined,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void> {
    return this.notifications.notify(
      tx as EntityManager,
      userId,
      NotificationType[kind],
      data,
    );
  }

  notifyAdmins(
    tx: TransactionContext,
    kind: NotificationKind,
    data: NotificationData,
  ): Promise<void> {
    return this.notifications.notifyAdmins(
      tx as EntityManager,
      NotificationType[kind],
      data,
    );
  }
}
