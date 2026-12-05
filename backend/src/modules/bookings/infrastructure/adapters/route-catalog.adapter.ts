import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { RouteRules } from '../../../../common/domain/references.js';
import { toRouteRules } from '../../../../common/infrastructure/reference-mappers.js';
import { RouteCatalogService } from '../../../routes/application/route-catalog.service.js';
import type { RouteCatalog } from '../../application/ports/route-catalog.port.js';
import type { TourInterval } from '../../domain/booking.js';

@Injectable()
export class RouteCatalogAdapter implements RouteCatalog {
  constructor(private readonly routes: RouteCatalogService) {}

  async findPublished(routeId: string): Promise<RouteRules | null> {
    const route = await this.routes.findById(routeId);
    return route ? toRouteRules(route) : null;
  }

  async getRoute(routeId: string, tx: TransactionContext): Promise<RouteRules> {
    return toRouteRules(await this.routes.getById(routeId, tx));
  }

  tourInterval(
    routeId: string,
    tourDate: string,
    startTime: string,
    tx?: TransactionContext,
  ): Promise<TourInterval> {
    return this.routes.tourInterval(routeId, tourDate, startTime, tx);
  }
}
