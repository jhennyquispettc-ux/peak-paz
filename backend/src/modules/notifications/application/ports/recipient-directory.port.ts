import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { NotificationRecipient } from '../../domain/notification.js';

export interface RecipientDirectory {
  findRecipient(
    userId: string,
    tx: TransactionContext,
  ): Promise<NotificationRecipient | null>;
  findActiveAdminIds(tx: TransactionContext): Promise<string[]>;
}

export const RECIPIENT_DIRECTORY = Symbol('RECIPIENT_DIRECTORY');
