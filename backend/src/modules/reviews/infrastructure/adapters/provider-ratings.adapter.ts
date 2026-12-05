import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../../common/domain/provider.js';
import { AgencyDirectoryService } from '../../../agencies/application/agency-directory.service.js';
import { GuideDirectoryService } from '../../../guides/application/guide-directory.service.js';
import type { ProviderRatings } from '../../application/ports/provider-ratings.port.js';

@Injectable()
export class ProviderRatingsAdapter implements ProviderRatings {
  constructor(
    private readonly guides: GuideDirectoryService,
    private readonly agencies: AgencyDirectoryService,
  ) {}

  update(
    provider: SanctionedProvider,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void> {
    return provider.kind === ProviderKind.GUIDE
      ? this.guides.updateRating(provider.id, ratingAverage, reviewsCount, tx)
      : this.agencies.updateRating(
          provider.id,
          ratingAverage,
          reviewsCount,
          tx,
        );
  }
}
