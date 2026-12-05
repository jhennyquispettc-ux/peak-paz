import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { GuideAgendaSlice } from '../domain/guide-schedule.js';
import { GuideAvailabilityService } from './guide-availability.service.js';
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
  type GuideSlotFilter,
} from './ports/guide.repository.js';

export interface ProviderAccountRef {
  id: string;
  userId: string;
  hiddenUntil: Date | null;
}

export interface BusyInterval {
  busyFrom: Date;
  busyUntil: Date;
}

@Injectable()
export class GuideDirectoryService {
  constructor(
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    private readonly availability: GuideAvailabilityService,
  ) {}

  async findProfileIdByUserId(userId: string): Promise<string | null> {
    const profile = await this.guides.findPlainByUserId(userId);
    return profile?.id ?? null;
  }

  async findUserIdByProfileId(profileId: string): Promise<string | null> {
    const profile = await this.guides.findPlainById(profileId);
    return profile?.userId ?? null;
  }

  async findAccount(
    profileId: string,
    tx?: TransactionContext,
  ): Promise<ProviderAccountRef | null> {
    const profile = await this.guides.findPlainById(profileId, tx);
    return profile
      ? {
          id: profile.id,
          userId: profile.userId,
          hiddenUntil: profile.hiddenUntil,
        }
      : null;
  }

  async findAccountByUserId(
    userId: string,
  ): Promise<ProviderAccountRef | null> {
    const profile = await this.guides.findPlainByUserId(userId);
    return profile
      ? {
          id: profile.id,
          userId: profile.userId,
          hiddenUntil: profile.hiddenUntil,
        }
      : null;
  }

  updateRating(
    profileId: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void> {
    return this.guides.updateRating(profileId, ratingAverage, reviewsCount, tx);
  }

  hideUntil(
    profileId: string,
    until: Date,
    tx: TransactionContext,
  ): Promise<void> {
    return this.guides.hideUntil(profileId, until, tx);
  }

  lockProfile(profileId: string, tx: TransactionContext): Promise<void> {
    return this.guides.lockById(profileId, tx);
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
    slot: GuideSlotFilter,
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
    busy: BusyInterval,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.hasCommitmentOverlap(
      profileId,
      busy.busyFrom,
      busy.busyUntil,
      tx,
    );
  }

  isBusy(
    profileId: string,
    busy: BusyInterval,
    exceptBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.guides.isBusy(
      profileId,
      busy.busyFrom,
      busy.busyUntil,
      exceptBookingId,
      tx,
    );
  }

  async loadAgenda(
    userId: string,
    from: string,
    to: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<GuideAgendaSlice | null> {
    const profile = await this.guides.findPlainByUserId(userId);
    if (!profile) return null;
    const [windows, commitments] = await Promise.all([
      this.availability.windowsBetween(profile, from, to),
      this.availability.commitmentsBetween(profile.id, rangeStart, rangeEnd),
    ]);
    return {
      guideProfileId: profile.id,
      mode: profile.availabilityMode,
      windows,
      commitments: commitments.map((commitment) => ({
        id: commitment.id,
        title: commitment.title,
        startsAt: commitment.startsAt,
        endsAt: commitment.endsAt,
        notes: commitment.notes,
      })),
    };
  }
}
