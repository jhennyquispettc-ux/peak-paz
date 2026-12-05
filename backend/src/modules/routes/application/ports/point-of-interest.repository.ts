import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  NewPointOfInterest,
  PointOfInterest,
} from '../../domain/route.js';

export interface PointOfInterestRepository {
  insert(data: NewPointOfInterest): Promise<PointOfInterest>;
  findInRoute(
    routeId: string,
    pointId: string,
  ): Promise<PointOfInterest | null>;
  save(point: PointOfInterest): Promise<PointOfInterest>;
  deleteInRoute(routeId: string, pointId: string): Promise<boolean>;
  findItineraryStops(
    routeId: string,
    tx?: TransactionContext,
  ): Promise<PointOfInterest[]>;
  countItineraryStops(routeId: string): Promise<number>;
}

export const POINT_OF_INTEREST_REPOSITORY = Symbol(
  'POINT_OF_INTEREST_REPOSITORY',
);
