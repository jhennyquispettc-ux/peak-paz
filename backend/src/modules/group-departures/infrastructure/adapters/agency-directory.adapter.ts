import { Injectable } from '@nestjs/common';
import { AgencyDirectoryService } from '../../../agencies/application/agency-directory.service.js';
import type {
  AgencyDirectory,
  PublishingEligibility,
} from '../../application/ports/agency-directory.port.js';

@Injectable()
export class AgencyDirectoryAdapter implements AgencyDirectory {
  constructor(private readonly agencies: AgencyDirectoryService) {}

  findIdByUserId(userId: string): Promise<string | null> {
    return this.agencies.findIdByUserId(userId);
  }

  findPublishingEligibility(
    userId: string,
  ): Promise<PublishingEligibility | null> {
    return this.agencies.findPublishingEligibility(userId);
  }
}
