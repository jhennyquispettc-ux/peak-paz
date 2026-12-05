import { Injectable } from '@nestjs/common';
import { AgencyDirectoryService } from '../../../agencies/application/agency-directory.service.js';
import { GuideDirectoryService } from '../../../guides/application/guide-directory.service.js';
import type { ProviderDirectory } from '../../application/ports/provider-directory.port.js';

@Injectable()
export class ProviderDirectoryAdapter implements ProviderDirectory {
  constructor(
    private readonly guides: GuideDirectoryService,
    private readonly agencies: AgencyDirectoryService,
  ) {}

  findGuideProfileIdByUserId(userId: string): Promise<string | null> {
    return this.guides.findProfileIdByUserId(userId);
  }

  findAgencyIdByUserId(userId: string): Promise<string | null> {
    return this.agencies.findIdByUserId(userId);
  }
}
