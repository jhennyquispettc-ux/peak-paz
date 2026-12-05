import { DomainError } from '../../../common/domain/domain-error.js';

export class MessagingUnavailableError extends DomainError {
  constructor() {
    super(
      'MESSAGING_UNAVAILABLE',
      'The verification service did not answer through RabbitMQ.',
    );
  }
}
