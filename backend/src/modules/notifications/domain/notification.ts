import type { Locale } from '../../../common/domain/references.js';
import type {
  NotificationStatus,
  NotificationType,
} from './notifications.enums.js';
import type { RenderedNotification } from './templates.js';

export interface Notification {
  id: string;
  userId: string;
  type: string;
  subject: string;
  body: string;
  link: string | null;
  status: NotificationStatus;
  sentAt: Date | null;
  readAt: Date | null;
  lastError: string | null;
  createdAt: Date;
}

export interface NewNotification extends RenderedNotification {
  userId: string;
  type: NotificationType;
}

export interface NotificationRecipient {
  id: string;
  language: Locale;
}

export interface PendingEmail extends Notification {
  recipient: {
    email: string;
    firstName: string;
  };
}
