import { Injectable } from '@nestjs/common';
import { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import { missingDocumentTypes } from '../../../../common/verification/verification-documents.js';
import { REQUIRED_AGENCY_DOCUMENTS } from '../../../agencies/agencies.enums.js';
import { AgenciesRepository } from '../../../agencies/repositories/agencies.repository.js';
import type {
  AgencyDirectory,
  PublishingEligibility,
} from '../../application/ports/agency-directory.port.js';

@Injectable()
export class AgencyDirectoryAdapter implements AgencyDirectory {
  constructor(private readonly agencies: AgenciesRepository) {}

  async findIdByUserId(userId: string): Promise<string | null> {
    const agency = await this.agencies.findIdByUserId(userId);
    return agency?.id ?? null;
  }

  async findPublishingEligibility(
    userId: string,
  ): Promise<PublishingEligibility | null> {
    const agency = await this.agencies.findByUserId(userId);
    if (!agency) return null;
    return {
      agencyId: agency.id,
      approved: agency.verificationStatus === VerificationStatus.APPROVED,
      documentsCurrent:
        missingDocumentTypes(REQUIRED_AGENCY_DOCUMENTS, agency.documents ?? [])
          .length === 0,
    };
  }
}
