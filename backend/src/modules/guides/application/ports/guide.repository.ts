import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import type { GuideCredentialType } from '../../domain/guides.enums.js';
import type {
  GuideDocument,
  GuideProfile,
  GuideProfileDetail,
  GuideWithDocuments,
  NewGuideProfile,
} from '../../domain/guide-profile.js';

export interface GuidePageFilters {
  skip: number;
  take: number;
  status?: VerificationStatus;
  search?: string;
}

export interface GuideSlotFilter {
  date: string;
  weekday: number;
  startTime: string;
  busyFrom: Date;
  busyUntil: Date;
}

export interface GuideAvailabilityFilters {
  routeId: string;
  guideProfileId?: string;
  slot?: GuideSlotFilter;
}

export interface GuideRepository {
  findById(id: string): Promise<GuideProfileDetail | null>;
  findByUserId(userId: string): Promise<GuideProfileDetail | null>;
  findPublicById(id: string): Promise<GuideProfileDetail | null>;
  findAvailableForRoute(
    filters: GuideAvailabilityFilters,
    tx?: TransactionContext,
  ): Promise<GuideWithDocuments[]>;
  hasBlockingBooking(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
  ): Promise<boolean>;
  isBusy(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
    excludeBookingId: string,
    tx: TransactionContext,
  ): Promise<boolean>;
  hasCommitmentOverlap(
    guideProfileId: string,
    busyFrom: Date,
    busyUntil: Date,
    tx: TransactionContext,
  ): Promise<boolean>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  lockByUserId(
    userId: string,
    tx: TransactionContext,
  ): Promise<GuideProfile | null>;
  lockWithDocumentsById(
    id: string,
    tx: TransactionContext,
  ): Promise<GuideWithDocuments | null>;
  lockWithDocumentsByUserId(
    userId: string,
    tx: TransactionContext,
  ): Promise<GuideWithDocuments | null>;
  findPlainByUserId(userId: string): Promise<GuideProfile | null>;
  findWithDocumentsByUserId(
    userId: string,
  ): Promise<(GuideProfile & { documents: GuideDocument[] }) | null>;
  findPlainById(
    id: string,
    tx?: TransactionContext,
  ): Promise<GuideProfile | null>;
  updateRating(
    id: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void>;
  hideUntil(id: string, until: Date, tx: TransactionContext): Promise<void>;
  resetApprovalIfApproved(id: string, tx: TransactionContext): Promise<void>;
  setCredentialType(
    id: string,
    credentialType: GuideCredentialType,
    tx: TransactionContext,
  ): Promise<void>;
  insert(data: NewGuideProfile, tx: TransactionContext): Promise<GuideProfile>;
  save(profile: GuideProfile, tx?: TransactionContext): Promise<GuideProfile>;
  findPage(filters: GuidePageFilters): Promise<Page<GuideWithDocuments>>;
}

export const GUIDE_REPOSITORY = Symbol('GUIDE_REPOSITORY');
