import { Injectable } from '@nestjs/common';
import { GuideProfilesService } from '../../../guides/application/guide-profiles.service.js';
import type { GuideAccessLookup } from '../../application/ports/guide-access.port.js';
import type { GuideAccess } from '../../domain/session-access.js';

@Injectable()
export class GuideAccessAdapter implements GuideAccessLookup {
  constructor(private readonly guides: GuideProfilesService) {}

  findByUserId(userId: string): Promise<GuideAccess | null> {
    return this.guides.accessSummary(userId);
  }
}
