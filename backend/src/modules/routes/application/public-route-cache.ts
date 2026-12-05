import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import { TtlCache } from '../../../common/application/ttl-cache.js';
import type { Page } from '../../../common/domain/page.js';
import type { Itinerary } from '../domain/itinerary.js';
import type { Route, RouteSummary } from '../domain/route.js';

const PUBLIC_ROUTE_TTL_MS = 30_000;
const PUBLIC_ROUTE_MAX_ENTRIES = 500;

@Injectable()
export class PublicRouteCache {
  readonly catalog: TtlCache<Page<RouteSummary>>;
  readonly details: TtlCache<Route>;
  readonly itineraries: TtlCache<Itinerary>;

  constructor(@Inject(CLOCK) clock: Clock) {
    const now = () => clock.now().getTime();
    this.catalog = new TtlCache(
      PUBLIC_ROUTE_TTL_MS,
      PUBLIC_ROUTE_MAX_ENTRIES,
      now,
    );
    this.details = new TtlCache(
      PUBLIC_ROUTE_TTL_MS,
      PUBLIC_ROUTE_MAX_ENTRIES,
      now,
    );
    this.itineraries = new TtlCache(
      PUBLIC_ROUTE_TTL_MS,
      PUBLIC_ROUTE_MAX_ENTRIES,
      now,
    );
  }

  invalidate(): void {
    this.catalog.invalidateAll();
    this.details.invalidateAll();
    this.itineraries.invalidateAll();
  }
}
