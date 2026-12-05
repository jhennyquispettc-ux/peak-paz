import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { Route } from '../domain/route.js';
import { RouteNotFoundError } from '../domain/routes.errors.js';
import type { TourInterval } from '../domain/tour-interval.js';
import {
  ROUTE_REPOSITORY,
  type RouteRepository,
} from './ports/route.repository.js';
import { TourIntervalService } from './tour-interval.service.js';

@Injectable()
export class RouteCatalogService {
  constructor(
    @Inject(ROUTE_REPOSITORY) private readonly routes: RouteRepository,
    private readonly tourIntervals: TourIntervalService,
  ) {}

  findById(routeId: string, tx?: TransactionContext): Promise<Route | null> {
    return this.routes.findById(routeId, tx);
  }

  async getById(routeId: string, tx?: TransactionContext): Promise<Route> {
    const route = await this.routes.findById(routeId, tx);
    if (!route) throw new RouteNotFoundError();
    return route;
  }

  findPublishedBySlug(slug: string): Promise<Route | null> {
    return this.routes.findPublishedBySlug(slug);
  }

  async tourInterval(
    routeId: string,
    tourDate: string,
    startTime: string,
    tx?: TransactionContext,
  ): Promise<TourInterval> {
    const route = await this.getById(routeId, tx);
    return this.tourIntervals.forTour(route, tourDate, startTime, tx);
  }
}
