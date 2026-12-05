import { Injectable } from '@nestjs/common';
import { AgenciesRepository } from '../../../agencies/repositories/agencies.repository.js';
import { GuidesRepository } from '../../../guides/repositories/guides.repository.js';
import type { ProviderDirectory } from '../../application/ports/provider-directory.port.js';

@Injectable()
export class ProviderDirectoryAdapter implements ProviderDirectory {
  constructor(
    private readonly guides: GuidesRepository,
    private readonly agencies: AgenciesRepository,
  ) {}

  async findGuideProfileIdByUserId(userId: string): Promise<string | null> {
    const profile = await this.guides.findIdByUserId(userId);
    return profile?.id ?? null;
  }

  async findAgencyIdByUserId(userId: string): Promise<string | null> {
    const agency = await this.agencies.findIdByUserId(userId);
    return agency?.id ?? null;
  }
}
