import { DomainError } from '../../../common/domain/domain-error.js';

export class NotificationNotFoundError extends DomainError {
  constructor() {
    super('NOTIFICATION_NOT_FOUND', 'Notification not found.');
  }
}
