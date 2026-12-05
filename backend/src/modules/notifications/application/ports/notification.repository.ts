import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  NewNotification,
  Notification,
  NotificationRecipient,
  PendingEmail,
} from '../../domain/notification.js';

export interface NotificationRepository {
  create(data: NewNotification, tx: TransactionContext): Promise<Notification>;
  findRecipient(
    userId: string,
    tx: TransactionContext,
  ): Promise<NotificationRecipient | null>;
  findActiveAdminIds(tx: TransactionContext): Promise<string[]>;
  findPendingEmail(id: string): Promise<PendingEmail | null>;
  markSent(id: string, sentAt: Date): Promise<void>;
  markFailed(id: string, error: string): Promise<void>;
  findPage(
    userId: string,
    skip: number,
    take: number,
    unreadOnly: boolean,
  ): Promise<Page<Notification>>;
  countUnread(userId: string): Promise<number>;
  markRead(userId: string, id: string, readAt: Date): Promise<boolean>;
  markAllRead(userId: string, readAt: Date): Promise<number>;
}

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');
