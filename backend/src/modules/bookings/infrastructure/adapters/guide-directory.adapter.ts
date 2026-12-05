import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { GuideCommitment } from '../../../guides/entities/guide-commitment.entity.js';
import { GuidesRepository } from '../../../guides/repositories/guides.repository.js';
import type {
  GuideDirectory,
  GuideSlot,
} from '../../application/ports/guide-directory.port.js';
import type { BusyWindow } from '../../domain/booking.js';

@Injectable()
export class GuideDirectoryAdapter implements GuideDirectory {
  constructor(private readonly guides: GuidesRepository) {}

  async findProfileIdByUserId(userId: string): Promise<string | null> {
    const profile = await this.guides.findIdByUserId(userId);
    return profile?.id ?? null;
  }

  async findUserIdByProfileId(profileId: string): Promise<string | null> {
    const profile = await this.guides.findPlainById(profileId);
    return profile?.userId ?? null;
  }

  lockProfile(profileId: string, tx: TransactionContext): Promise<void> {
    return this.guides.lockById(profileId, tx as EntityManager);
  }

  async isApprovedForRoute(
    routeId: string,
    profileId: string,
  ): Promise<boolean> {
    const found = await this.guides.findAvailableForRoute({
      routeId,
      guideProfileId: profileId,
    });
    return found.length > 0;
  }

  async isAvailableAt(
    routeId: string,
    profileId: string,
    slot: GuideSlot,
  ): Promise<boolean> {
    const found = await this.guides.findAvailableForRoute({
      routeId,
      guideProfileId: profileId,
      slot,
    });
    return found.length > 0;
  }

  hasCommitmentOverlap(
    profileId: string,
    busy: BusyWindow,
    tx: TransactionContext,
  ): Promise<boolean> {
    return (tx as EntityManager)
      .getRepository(GuideCommitment)
      .createQueryBuilder('commitment')
      .where('commitment.guideProfileId = :guideProfileId', {
        guideProfileId: profileId,
      })
      .andWhere('commitment.startsAt < :busyUntil', busy)
      .andWhere('commitment.endsAt > :busyFrom', busy)
      .getExists();
  }

  isBusy(
    profileId: string,
    busy: BusyWindow,
    exceptBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.isBusy(
      profileId,
      busy.busyFrom,
      busy.busyUntil,
      exceptBookingId,
      tx as EntityManager,
    );
  }
}
