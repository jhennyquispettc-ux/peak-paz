import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { UploadedFileData } from '../../../../common/types/uploaded-file.js';
import type { ProviderRef } from '../../domain/provider.js';

export type SanctionLevelName = 'NONE' | 'HIDDEN' | 'SUSPENDED';

export interface StrikeRequest {
  provider: ProviderRef;
  subjectId: string;
  reason: 'NO_SHOW' | 'COMPLAINT';
  weight: number;
  adminId: string;
}

export interface IssuedStrike {
  strikeId: string;
  activeStrikes: number;
  sanction: SanctionLevelName;
}

export interface StrikeView {
  readonly id: string;
}

export interface StrikeIssuer {
  issue(
    request: StrikeRequest,
    now: Date,
    tx: TransactionContext,
  ): Promise<IssuedStrike>;
  findStrike(strikeId: string): Promise<StrikeView | null>;
}

export const STRIKE_ISSUER = Symbol('STRIKE_ISSUER');

export interface PenaltySettlement {
  settle(
    provider: ProviderRef,
    available: number,
    tx: TransactionContext,
  ): Promise<number>;
}

export const PENALTY_SETTLEMENT = Symbol('PENALTY_SETTLEMENT');

export type StoredEvidence = object;

export interface CancellationCases {
  storeEvidence(
    folder: string,
    file: UploadedFileData | undefined,
  ): Promise<StoredEvidence | null>;
  discardEvidence(evidence: StoredEvidence | null): Promise<void>;
  openForBooking(
    booking: { id: string; code: string; totalAmount: number },
    evidence: StoredEvidence | null,
    tx: TransactionContext,
  ): Promise<{ id: string }>;
  openForDeparture(
    data: { groupDepartureId: string; reason: string; fineBaseAmount: number },
    evidence: StoredEvidence | null,
    tx: TransactionContext,
  ): Promise<{ id: string }>;
}

export const CANCELLATION_CASES = Symbol('CANCELLATION_CASES');
