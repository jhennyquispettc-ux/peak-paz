import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { GuideProfilesService } from '../../../guides/application/guide-profiles.service.js';
import type { GuideIdentity } from '../../application/ports/guide-identity.port.js';

@Injectable()
export class GuideIdentityAdapter implements GuideIdentity {
  constructor(private readonly guides: GuideProfilesService) {}

  lockAndCheckApproved(
    userId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.lockAndCheckApproved(userId, tx);
  }
}
