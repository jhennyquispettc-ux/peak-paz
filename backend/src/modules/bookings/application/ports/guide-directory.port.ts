import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { BusyWindow } from '../../domain/booking.js';

export interface GuideSlot extends BusyWindow {
  date: string;
  weekday: number;
  startTime: string;
}

export interface GuideDirectory {
  findProfileIdByUserId(userId: string): Promise<string | null>;
  findUserIdByProfileId(profileId: string): Promise<string | null>;
  lockProfile(profileId: string, tx: TransactionContext): Promise<void>;
  isApprovedForRoute(routeId: string, profileId: string): Promise<boolean>;
  isAvailableAt(
    routeId: string,
    profileId: string,
    slot: GuideSlot,
  ): Promise<boolean>;
  hasCommitmentOverlap(
    profileId: string,
    busy: BusyWindow,
    tx: TransactionContext,
  ): Promise<boolean>;
  isBusy(
    profileId: string,
    busy: BusyWindow,
    exceptBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean>;
}

export const GUIDE_DIRECTORY = Symbol('GUIDE_DIRECTORY');
