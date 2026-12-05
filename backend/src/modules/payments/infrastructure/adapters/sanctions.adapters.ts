import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';
import type { StoredFile } from '../../../../storage/storage.service.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../strikes/sanctions.js';
import { CancellationReviewsService } from '../../../strikes/services/cancellation-reviews.service.js';
import { FinesService } from '../../../strikes/services/fines.service.js';
import { StrikeIssuerService } from '../../../strikes/services/strike-issuer.service.js';
import { StrikeReason } from '../../../strikes/strikes.enums.js';
import type {
  CancellationCases,
  IssuedStrike,
  PenaltySettlement,
  StoredEvidence,
  StrikeIssuer,
  StrikeRequest,
  StrikeView,
} from '../../application/ports/sanctions.port.js';
import type { ProviderRef } from '../../domain/provider.js';

function toSanctionedProvider(provider: ProviderRef): SanctionedProvider {
  return { kind: provider.kind as ProviderKind, id: provider.id };
}

@Injectable()
export class StrikeIssuerAdapter implements StrikeIssuer {
  constructor(private readonly issuer: StrikeIssuerService) {}

  async issue(
    request: StrikeRequest,
    now: Date,
    tx: TransactionContext,
  ): Promise<IssuedStrike> {
    const issued = await this.issuer.issue(
      {
        provider: toSanctionedProvider(request.provider),
        subjectId: request.subjectId,
        reason: StrikeReason[request.reason],
        weight: request.weight,
        adminId: request.adminId,
      },
      now,
      tx as EntityManager,
    );
    return {
      strikeId: issued.strikeId,
      activeStrikes: issued.sanction.activeStrikes,
      sanction: issued.sanction.level,
    };
  }

  async findStrike(strikeId: string): Promise<StrikeView | null> {
    return this.issuer.findDto(strikeId);
  }
}

@Injectable()
export class PenaltySettlementAdapter implements PenaltySettlement {
  constructor(private readonly fines: FinesService) {}

  settle(
    provider: ProviderRef,
    available: number,
    tx: TransactionContext,
  ): Promise<number> {
    return this.fines.settle(
      toSanctionedProvider(provider),
      available,
      tx as EntityManager,
    );
  }
}

@Injectable()
export class CancellationCasesAdapter implements CancellationCases {
  constructor(private readonly reviews: CancellationReviewsService) {}

  storeEvidence(
    folder: string,
    file: UploadedFileData | undefined,
  ): Promise<StoredEvidence | null> {
    return this.reviews.storeEvidence(folder, file);
  }

  discardEvidence(evidence: StoredEvidence | null): Promise<void> {
    return this.reviews.discardEvidence(evidence as StoredFile | null);
  }

  openForBooking(
    booking: { id: string; code: string; totalAmount: number },
    evidence: StoredEvidence | null,
    tx: TransactionContext,
  ): Promise<{ id: string }> {
    return this.reviews.openForBooking(
      booking,
      evidence as StoredFile | null,
      tx as EntityManager,
    );
  }

  openForDeparture(
    data: { groupDepartureId: string; reason: string; fineBaseAmount: number },
    evidence: StoredEvidence | null,
    tx: TransactionContext,
  ): Promise<{ id: string }> {
    return this.reviews.openForDeparture(
      data,
      evidence as StoredFile | null,
      tx as EntityManager,
    );
  }
}
