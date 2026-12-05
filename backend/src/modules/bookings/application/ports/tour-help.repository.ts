import type { Page } from '../../../../common/domain/page.js';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { TourHelpStatus } from '../../domain/bookings.enums.js';
import type {
  NewTourHelpRequest,
  TourHelpRequest,
} from '../../domain/tour-help-request.js';

export interface TourHelpPageFilters {
  skip: number;
  take: number;
  status?: TourHelpStatus;
}

export interface TourHelpRepository {
  insert(
    data: NewTourHelpRequest,
    tx: TransactionContext,
  ): Promise<TourHelpRequest>;
  save(help: TourHelpRequest, tx: TransactionContext): Promise<TourHelpRequest>;
  hasOpen(bookingId: string, tx: TransactionContext): Promise<boolean>;
  findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<TourHelpRequest | null>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  findByBooking(bookingId: string): Promise<TourHelpRequest[]>;
  findPage(filters: TourHelpPageFilters): Promise<Page<TourHelpRequest>>;
}

export const TOUR_HELP_REPOSITORY = Symbol('TOUR_HELP_REPOSITORY');
