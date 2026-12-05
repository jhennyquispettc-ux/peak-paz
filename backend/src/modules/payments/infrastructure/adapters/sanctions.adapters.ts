import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';
import type { StoredFile } from '../../../../common/application/ports/file-storage.port.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../../common/domain/provider.js';
import { CancellationReviewsService } from '../../../strikes/application/cancellation-reviews.service.js';
import { FinesService } from '../../../strikes/application/fines.service.js';
import { StrikeIssuerService } from '../../../strikes/application/strike-issuer.service.js';
import { StrikeReason } from '../../../strikes/domain/strikes.enums.js';
import { StrikeDto } from '../../../strikes/infrastructure/http/dto/strike.dto.js';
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
      tx,
    );
    return {
      strikeId: issued.strikeId,
      activeStrikes: issued.sanction.activeStrikes,
      sanction: issued.sanction.level,
    };
  }

  async findStrike(strikeId: string): Promise<StrikeView | null> {
    const strike = await this.issuer.findStrike(strikeId);
    return strike ? StrikeDto.fromStrike(strike) : null;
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
    return this.fines.settle(toSanctionedProvider(provider), available, tx);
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
      tx,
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
      tx,
    );
  }
}
