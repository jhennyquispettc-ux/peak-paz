import { Injectable } from '@nestjs/common';
import { RouteCatalogService } from '../../../routes/application/route-catalog.service.js';
import type { GuideRouteCatalog } from '../../application/ports/guide-route-catalog.port.js';
import type { PublishedRouteReference } from '../../domain/guide-profile.js';
import { toPublishedRoute } from '../persistence/guide.mapper.js';

@Injectable()
export class GuideRouteCatalogAdapter implements GuideRouteCatalog {
  constructor(private readonly routes: RouteCatalogService) {}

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

  tourInterval(
    routeId: string,
    date: string,
    startTime: string,
  ): Promise<{ startsAt: Date; endsAt: Date }> {
    return this.routes.tourInterval(routeId, date, startTime);
  }
}
