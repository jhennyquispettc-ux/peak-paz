import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { hasCurrentAgencyDocuments } from '../domain/agency.js';
import {
  AGENCY_REPOSITORY,
  type AgencyRepository,
} from './ports/agency.repository.js';

export interface AgencyAccountRef {
  id: string;
  userId: string;
  hiddenUntil: Date | null;
}

export interface AgencyPublishingEligibility {
  agencyId: string;
  approved: boolean;
  documentsCurrent: boolean;
}

@Injectable()
export class AgencyDirectoryService {
  constructor(
    @Inject(AGENCY_REPOSITORY) private readonly agencies: AgencyRepository,
  ) {}

  async findIdByUserId(userId: string): Promise<string | null> {
    const agency = await this.agencies.findPlainByUserId(userId);
    return agency?.id ?? null;
  }

  async findAccount(
    agencyId: string,
    tx?: TransactionContext,
  ): Promise<AgencyAccountRef | null> {
    const agency = await this.agencies.findPlainById(agencyId, tx);
    return agency
      ? {
          id: agency.id,
          userId: agency.userId,
          hiddenUntil: agency.hiddenUntil,
        }
      : null;
  }

  async findAccountByUserId(userId: string): Promise<AgencyAccountRef | null> {
    const agency = await this.agencies.findPlainByUserId(userId);
    return agency
      ? {
          id: agency.id,
          userId: agency.userId,
          hiddenUntil: agency.hiddenUntil,
        }
      : null;
  }

  updateRating(
    agencyId: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void> {
    return this.agencies.updateRating(
      agencyId,
      ratingAverage,
      reviewsCount,
      tx,
    );
  }

  hideUntil(
    agencyId: string,
    until: Date,
    tx: TransactionContext,
  ): Promise<void> {
    return this.agencies.hideUntil(agencyId, until, tx);
  }

  async findPublishingEligibility(
    userId: string,
  ): Promise<AgencyPublishingEligibility | null> {
    const agency = await this.agencies.findByUserId(userId);
    if (!agency) return null;
    return {
      agencyId: agency.id,
      approved: agency.verificationStatus === VerificationStatus.APPROVED,
      documentsCurrent: hasCurrentAgencyDocuments(agency.documents),
    };
  }
}
