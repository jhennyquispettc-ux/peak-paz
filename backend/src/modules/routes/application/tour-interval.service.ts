import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import { buildItinerary } from '../domain/itinerary.js';
import type { Route } from '../domain/route.js';
import { tourInterval, type TourInterval } from '../domain/tour-interval.js';
import {
  POINT_OF_INTEREST_REPOSITORY,
  type PointOfInterestRepository,
} from './ports/point-of-interest.repository.js';

@Injectable()
export class TourIntervalService {
  constructor(
    @Inject(POINT_OF_INTEREST_REPOSITORY)
    private readonly points: PointOfInterestRepository,
  ) {}

  async forTour(
    route: Pick<Route, 'id' | 'days' | 'startTimeFrom' | 'startTimeTo'>,
    tourDate: string,
    startTime: string,
    tx?: TransactionContext,
  ): Promise<TourInterval> {
    const stops = await this.points.findItineraryStops(route.id, tx);
    const itinerary = buildItinerary(route, stops, startTime);
    return tourInterval(route, itinerary, tourDate, startTime);
  }
}
