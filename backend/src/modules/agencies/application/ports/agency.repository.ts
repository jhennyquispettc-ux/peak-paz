import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { VerificationStatus } from '../../../../common/enums/verification-status.enum.js';
import type { Agency, AgencyDetail, NewAgency } from '../../domain/agency.js';

export interface AgencyPageFilters {
  skip: number;
  take: number;
  status?: VerificationStatus;
  search?: string;
}

export interface AgencyRepository {
  findById(id: string): Promise<AgencyDetail | null>;
  findByUserId(userId: string): Promise<AgencyDetail | null>;
  findPlainById(id: string, tx?: TransactionContext): Promise<Agency | null>;
  findPlainByUserId(userId: string): Promise<Agency | null>;
  existsByTaxId(taxId: string): Promise<boolean>;
  updateRating(
    id: string,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void>;
  hideUntil(id: string, until: Date, tx: TransactionContext): Promise<void>;
  insert(data: NewAgency, tx: TransactionContext): Promise<Agency>;
  save(agency: Agency, tx?: TransactionContext): Promise<Agency>;
  findPage(filters: AgencyPageFilters): Promise<Page<AgencyDetail>>;
}

export const AGENCY_REPOSITORY = Symbol('AGENCY_REPOSITORY');
