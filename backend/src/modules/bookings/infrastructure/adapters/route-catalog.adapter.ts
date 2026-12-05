import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { RouteRules } from '../../../../common/domain/references.js';
import { toRouteRules } from '../../../../common/infrastructure/reference-mappers.js';
import { Route } from '../../../routes/entities/route.entity.js';
import { RoutesRepository } from '../../../routes/repositories/routes.repository.js';
import { TourIntervalService } from '../../../routes/services/tour-interval.service.js';
import type { RouteCatalog } from '../../application/ports/route-catalog.port.js';
import type { TourInterval } from '../../domain/booking.js';

@Injectable()
export class RouteCatalogAdapter implements RouteCatalog {
  constructor(
    private readonly routes: RoutesRepository,
    private readonly tourIntervals: TourIntervalService,
  ) {}

  async findPublished(routeId: string): Promise<RouteRules | null> {
    const route = await this.routes.findById(routeId);
    return route ? toRouteRules(route) : null;
  }

  async getRoute(routeId: string, tx: TransactionContext): Promise<RouteRules> {
    const route = await (tx as EntityManager)
      .getRepository(Route)
      .findOneByOrFail({ id: routeId });
    return toRouteRules(route);
  }

  async tourInterval(
    routeId: string,
    tourDate: string,
    startTime: string,
    tx?: TransactionContext,
  ): Promise<TourInterval> {
    const manager = tx as EntityManager | undefined;
    const route = manager
      ? await manager.getRepository(Route).findOneByOrFail({ id: routeId })
      : await this.routes.findById(routeId);
    return this.tourIntervals.forTour(route!, tourDate, startTime, manager);
  }
}
