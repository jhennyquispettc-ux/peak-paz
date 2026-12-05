import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { GuideDirectoryService } from '../../../guides/application/guide-directory.service.js';
import type {
  GuideDirectory,
  GuideSlot,
} from '../../application/ports/guide-directory.port.js';
import type { BusyWindow } from '../../domain/booking.js';

@Injectable()
export class GuideDirectoryAdapter implements GuideDirectory {
  constructor(private readonly guides: GuideDirectoryService) {}

  findProfileIdByUserId(userId: string): Promise<string | null> {
    return this.guides.findProfileIdByUserId(userId);
  }

  findUserIdByProfileId(profileId: string): Promise<string | null> {
    return this.guides.findUserIdByProfileId(profileId);
  }

  lockProfile(profileId: string, tx: TransactionContext): Promise<void> {
    return this.guides.lockProfile(profileId, tx);
  }

  isApprovedForRoute(routeId: string, profileId: string): Promise<boolean> {
    return this.guides.isApprovedForRoute(routeId, profileId);
  }

  isAvailableAt(
    routeId: string,
    profileId: string,
    slot: GuideSlot,
  ): Promise<boolean> {
    return this.guides.isAvailableAt(routeId, profileId, slot);
  }

  hasCommitmentOverlap(
    profileId: string,
    busy: BusyWindow,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.hasCommitmentOverlap(profileId, busy, tx);
  }

  isBusy(
    profileId: string,
    busy: BusyWindow,
    exceptBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.isBusy(profileId, busy, exceptBookingId, tx);
  }
}
