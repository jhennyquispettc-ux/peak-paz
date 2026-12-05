import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { UserAccountsService } from '../../../users/application/user-accounts.service.js';
import type { RecipientDirectory } from '../../application/ports/recipient-directory.port.js';
import type { NotificationRecipient } from '../../domain/notification.js';

@Injectable()
export class RecipientDirectoryAdapter implements RecipientDirectory {
  constructor(private readonly users: UserAccountsService) {}

  async findRecipient(
    userId: string,
    tx: TransactionContext,
  ): Promise<NotificationRecipient | null> {
    const user = await this.users.findById(userId, tx);
    return user ? { id: user.id, language: user.language } : null;
  }

  findActiveAdminIds(tx: TransactionContext): Promise<string[]> {
    return this.users.findActiveAdminIds(tx);
  }
}
