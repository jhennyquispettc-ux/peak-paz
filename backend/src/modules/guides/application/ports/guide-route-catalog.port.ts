import type { PublishedRouteReference } from '../../domain/guide-profile.js';

export interface GuideRouteCatalog {
  findById(routeId: string): Promise<PublishedRouteReference | null>;
  findPublishedBySlug(slug: string): Promise<PublishedRouteReference | null>;
  tourInterval(
    routeId: string,
    date: string,
    startTime: string,
  ): Promise<{ startsAt: Date; endsAt: Date }>;
}

export const GUIDE_ROUTE_CATALOG = Symbol('GUIDE_ROUTE_CATALOG');
