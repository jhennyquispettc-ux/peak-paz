import { Inject, Injectable } from '@nestjs/common';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import { RouteNotFoundError } from '../../../common/domain/catalog-errors.js';
import { weekdayOf } from '../../../common/time/la-paz-time.js';
import { busyWindow } from '../domain/availability-rules.js';
import type {
  GuideProfileDetail,
  GuideWithDocuments,
} from '../domain/guide-profile.js';
import { GuideNotFoundError } from '../domain/guides.errors.js';
import {
  GUIDE_ROUTE_CATALOG,
  type GuideRouteCatalog,
} from './ports/guide-route-catalog.port.js';
import {
  GUIDE_REPOSITORY,
  type GuideRepository,
  type GuideSlotFilter,
} from './ports/guide.repository.js';

export interface AvailableGuidesQuery {
  date?: string;
  startTime?: string;
}

@Injectable()
export class PublicGuidesService {
  constructor(
    @Inject(GUIDE_REPOSITORY) private readonly guides: GuideRepository,
    @Inject(GUIDE_ROUTE_CATALOG) private readonly routes: GuideRouteCatalog,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
  ) {}

  async getById(id: string): Promise<GuideProfileDetail> {
    const profile = await this.guides.findPublicById(id);
    if (!profile) throw new GuideNotFoundError();
    return profile;
  }

  async listForRoute(
    slug: string,
    query: AvailableGuidesQuery,
  ): Promise<GuideWithDocuments[]> {
    const route = await this.routes.findPublishedBySlug(slug);
    if (!route) throw new RouteNotFoundError();
    let slot: GuideSlotFilter | undefined;
    if (query.date && query.startTime) {
      const interval = await this.routes.tourInterval(
        route.id,
        query.date,
        query.startTime,
      );
      const buffer = await this.settings.getNumber('SCHEDULE_BUFFER_MIN');
      slot = {
        date: query.date,
        weekday: weekdayOf(query.date),
        startTime: query.startTime,
        ...busyWindow(interval, buffer),
      };
    }
    return this.guides.findAvailableForRoute({ routeId: route.id, slot });
  }
}
