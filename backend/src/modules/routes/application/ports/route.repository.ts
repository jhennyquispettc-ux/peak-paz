import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  NewRoute,
  Route,
  RouteFilters,
  RouteSummary,
} from '../../domain/route.js';

export interface RouteRepository {
  findById(id: string, tx?: TransactionContext): Promise<Route | null>;
  findDetailById(id: string): Promise<Route | null>;
  findPublishedBySlug(slug: string): Promise<Route | null>;
  findPublishedDetailBySlug(slug: string): Promise<Route | null>;
  findPage(filters: RouteFilters): Promise<Page<RouteSummary>>;
  insert(data: NewRoute): Promise<Route>;
  save(route: Route): Promise<Route>;
  softDelete(id: string): Promise<void>;
  replaceSpecies(routeId: string, speciesIds: string[]): Promise<void>;
}

export const ROUTE_REPOSITORY = Symbol('ROUTE_REPOSITORY');
