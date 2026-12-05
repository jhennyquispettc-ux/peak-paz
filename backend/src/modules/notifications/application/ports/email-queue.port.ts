import type { TransactionContext } from '../../../../common/application/unit-of-work.js';

export const NOTIFICATION_EMAIL_TOPIC = 'notification.email';

export interface EmailQueue {
  enqueue(tx: TransactionContext, notificationId: string): Promise<void>;
}

export const EMAIL_QUEUE = Symbol('EMAIL_QUEUE');
