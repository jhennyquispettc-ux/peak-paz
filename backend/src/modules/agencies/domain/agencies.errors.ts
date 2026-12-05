import { DomainError } from '../../../common/domain/domain-error.js';

export class AgencyNotFoundError extends DomainError {
  constructor() {
    super('AGENCY_NOT_FOUND', 'Agency not found.');
  }
}
