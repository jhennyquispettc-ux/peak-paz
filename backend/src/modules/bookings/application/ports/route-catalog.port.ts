import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { RouteRules } from '../../../../common/domain/references.js';
import type { TourInterval } from '../../domain/booking.js';

export interface RouteCatalog {
  findPublished(routeId: string): Promise<RouteRules | null>;
  getRoute(routeId: string, tx: TransactionContext): Promise<RouteRules>;
  tourInterval(
    routeId: string,
    tourDate: string,
    startTime: string,
    tx?: TransactionContext,
  ): Promise<TourInterval>;
}

export const ROUTE_CATALOG = Symbol('ROUTE_CATALOG');
