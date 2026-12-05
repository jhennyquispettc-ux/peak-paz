import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  FILE_STORAGE,
  type FileStorage,
  type OpenedFile,
  type StoredFile,
} from '../../../common/application/ports/file-storage.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../common/domain/provider.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import { prepareDocumentFile } from '../../verification/domain/verification-documents.js';
import { fineFor, SanctionLevel } from '../domain/sanctions.js';
import type { CancellationReview, Strike } from '../domain/strike.js';
import {
  CancellationDecision,
  CancellationReviewStatus,
  StrikeReason,
} from '../domain/strikes.enums.js';
import {
  CancellationReviewNotFoundError,
  CancellationReviewResolvedError,
  EvidenceNotFoundError,
  FineNotAllowedError,
  FinePercentRequiredError,
  FineTooHighError,
} from '../domain/strikes.errors.js';
import {
  CANCELLATION_REVIEW_REPOSITORY,
  type CancellationReviewRepository,
} from './ports/cancellation-review.repository.js';
import { StrikeIssuerService } from './strike-issuer.service.js';

export interface DepartureReviewData {
  groupDepartureId: string;
  reason: string;
  fineBaseAmount: number;
}

export interface CancellationReviewListing {
  skip: number;
  take: number;
  status?: CancellationReviewStatus;
}

export interface CancellationResolutionInput {
  decision: CancellationDecision;
  finePercent?: number;
  resolution: string;
}

export interface CancellationReviewDetail {
  review: CancellationReview;
  activeStrikes: number;
}

export interface CancellationResolution {
  review: CancellationReview;
  strike: Strike | null;
  activeStrikes: number;
  sanction: SanctionLevel;
  hiddenUntil: Date | null;
}

@Injectable()
export class CancellationReviewsService {
  constructor(
    @Inject(CANCELLATION_REVIEW_REPOSITORY)
    private readonly reviews: CancellationReviewRepository,
    private readonly issuer: StrikeIssuerService,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async storeEvidence(
    folder: string,
    file: UploadedFileData | undefined,
  ): Promise<StoredFile | null> {
    if (!file) return null;
    const prepared = prepareDocumentFile(file, undefined);
    return this.storage.save(`cancellations/${folder}`, prepared);
  }

  async discardEvidence(stored: StoredFile | null): Promise<void> {
    if (stored) await this.storage.remove(stored);
  }

  async openForBooking(
    booking: { id: string; code: string; totalAmount: number },
    evidence: StoredFile | null,
    tx: TransactionContext,
  ): Promise<CancellationReview> {
    await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
      kind: 'CANCELLATION_CASE',
      code: booking.code,
      section: 'cancelaciones',
    });
    return this.reviews.insert(
      {
        bookingId: booking.id,
        fineBaseAmount: booking.totalAmount,
        ...this.evidenceColumns(evidence),
      },
      tx,
    );
  }

  async openForDeparture(
    data: DepartureReviewData,
    evidence: StoredFile | null,
    tx: TransactionContext,
  ): Promise<CancellationReview> {
    await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
      kind: 'CANCELLATION_CASE',
      code: data.groupDepartureId.slice(0, 8),
      section: 'cancelaciones',
    });
    return this.reviews.insert(
      {
        groupDepartureId: data.groupDepartureId,
        reason: data.reason,
        fineBaseAmount: data.fineBaseAmount,
        ...this.evidenceColumns(evidence),
      },
      tx,
    );
  }

  list(listing: CancellationReviewListing): Promise<Page<CancellationReview>> {
    return this.reviews.findPage(listing);
  }

  async get(id: string): Promise<CancellationReviewDetail> {
    const review = await this.findOrFail(id);
    const activeStrikes = await this.issuer.countActive(
      this.providerOf(review),
      this.clock.now(),
    );
    return { review, activeStrikes };
  }

  async openEvidence(id: string): Promise<OpenedFile> {
    const review = await this.findOrFail(id);
    if (!review.evidenceUrl || !review.evidencePublicId) {
      throw new EvidenceNotFoundError();
    }
    return this.storage.open({
      url: review.evidenceUrl,
      publicId: review.evidencePublicId,
    });
  }

  async resolve(
    adminId: string,
    id: string,
    input: CancellationResolutionInput,
  ): Promise<CancellationResolution> {
    const withFine = input.decision === CancellationDecision.STRIKE_AND_FINE;
    if (withFine && input.finePercent === undefined) {
      throw new FinePercentRequiredError();
    }
    if (!withFine && input.finePercent !== undefined) {
      throw new FineNotAllowedError();
    }
    const maxFinePercent = await this.settings.getNumber('MAX_FINE_PERCENT');
    if (withFine && input.finePercent! > maxFinePercent) {
      throw new FineTooHighError(maxFinePercent);
    }

    const outcome = await this.unitOfWork.run(async (tx) => {
      await this.reviews.lockById(id, tx);
      const found = await this.reviews.findById(id, tx);
      if (!found) throw new CancellationReviewNotFoundError();
      if (found.status !== CancellationReviewStatus.PENDING) {
        throw new CancellationReviewResolvedError();
      }
      const now = this.clock.now();
      const provider = this.providerOf(found);

      const review: CancellationReview = {
        ...found,
        status: CancellationReviewStatus.RESOLVED,
        decision: input.decision,
        fineAmount: withFine
          ? fineFor(found.fineBaseAmount, input.finePercent!)
          : 0,
        resolution: input.resolution,
        resolvedById: adminId,
        resolvedAt: now,
      };
      await this.reviews.recordResolution(
        id,
        {
          status: review.status,
          decision: input.decision,
          fineAmount: review.fineAmount,
          resolution: input.resolution,
          resolvedById: adminId,
          resolvedAt: now,
        },
        tx,
      );

      if (input.decision === CancellationDecision.NO_SANCTION) {
        const activeStrikes = await this.issuer.countActive(provider, now, tx);
        return { review, strikeId: null, activeStrikes, sanction: null };
      }

      const issued = await this.issuer.issue(
        {
          provider,
          subjectId: found.bookingId ?? found.groupDepartureId!,
          reason: StrikeReason.CANCELLED_WITHOUT_WEATHER,
          weight: 1,
          adminId,
        },
        now,
        tx,
      );
      return {
        review,
        strikeId: issued.strikeId,
        activeStrikes: issued.sanction.activeStrikes,
        sanction: issued.sanction,
      };
    });

    return {
      review: outcome.review,
      strike: outcome.strikeId
        ? await this.issuer.findStrike(outcome.strikeId)
        : null,
      activeStrikes: outcome.activeStrikes,
      sanction: outcome.sanction?.level ?? SanctionLevel.NONE,
      hiddenUntil: outcome.sanction?.hiddenUntil ?? null,
    };
  }

  private providerOf(review: CancellationReview): SanctionedProvider {
    return review.groupDeparture
      ? { kind: ProviderKind.AGENCY, id: review.groupDeparture.agencyId }
      : { kind: ProviderKind.GUIDE, id: review.booking!.guideProfileId! };
  }

  private evidenceColumns(evidence: StoredFile | null) {
    return {
      evidenceUrl: evidence?.url ?? null,
      evidencePublicId: evidence?.publicId ?? null,
    };
  }

  private async findOrFail(id: string): Promise<CancellationReview> {
    const review = await this.reviews.findById(id);
    if (!review) throw new CancellationReviewNotFoundError();
    return review;
  }
}
