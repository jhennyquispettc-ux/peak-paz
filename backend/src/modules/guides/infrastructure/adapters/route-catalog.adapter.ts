import { Injectable } from '@nestjs/common';
import { RouteNotFoundError } from '../../../../common/domain/catalog-errors.js';
import { RoutesRepository } from '../../../routes/repositories/routes.repository.js';
import { TourIntervalService } from '../../../routes/services/tour-interval.service.js';
import type { GuideRouteCatalog } from '../../application/ports/guide-route-catalog.port.js';
import type { PublishedRouteReference } from '../../domain/guide-profile.js';
import { toPublishedRoute } from '../persistence/guide.mapper.js';

@Injectable()
export class GuideRouteCatalogAdapter implements GuideRouteCatalog {
  constructor(
    private readonly routes: RoutesRepository,
    private readonly tourIntervals: TourIntervalService,
  ) {}

  async findById(routeId: string): Promise<PublishedRouteReference | null> {
    const route = await this.routes.findById(routeId);
    return route ? toPublishedRoute(route) : null;
  }

  async findPublishedBySlug(
    slug: string,
  ): Promise<PublishedRouteReference | null> {
    const route = await this.routes.findPublishedBySlug(slug);
    return route ? toPublishedRoute(route) : null;
  }

  async tourInterval(
    routeId: string,
    date: string,
    startTime: string,
  ): Promise<{ startsAt: Date; endsAt: Date }> {
    const route = await this.routes.findById(routeId);
    if (!route) throw new RouteNotFoundError();
    return this.tourIntervals.forTour(route, date, startTime);
  }
}
