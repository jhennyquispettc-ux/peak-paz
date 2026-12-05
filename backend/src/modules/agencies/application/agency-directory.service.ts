import { Inject, Injectable } from '@nestjs/common';
import { VerificationStatus } from '../../../common/enums/verification-status.enum.js';
import { hasCurrentAgencyDocuments } from '../domain/agency.js';
import {
  AGENCY_REPOSITORY,
  type AgencyRepository,
} from './ports/agency.repository.js';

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
