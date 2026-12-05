import { DomainError } from '../../../common/domain/domain-error.js';

export class SettingNotFoundError extends DomainError {
  constructor() {
    super('SETTING_NOT_FOUND', 'Setting not found.');
  }
}
