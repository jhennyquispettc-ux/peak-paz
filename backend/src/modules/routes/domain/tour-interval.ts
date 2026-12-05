import {
  addDays,
  addMinutes,
  laPazInstant,
} from '../../../common/time/la-paz-time.js';
import type { Itinerary } from './itinerary.js';
import type { Route } from './route.js';

export interface TourInterval {
  startsAt: Date;
  endsAt: Date;
}

export function tourInterval(
  route: Pick<Route, 'days'>,
  itinerary: Itinerary,
  tourDate: string,
  startTime: string,
): TourInterval {
  const startsAt = laPazInstant(tourDate, startTime);
  const endOfLastDay = laPazInstant(addDays(tourDate, route.days), '00:00');
  const lastDay = itinerary.days.at(-1);

  if (!lastDay || lastDay.dayNumber !== route.days) {
    return { startsAt, endsAt: endOfLastDay };
  }
  const endsAt = addMinutes(
    laPazInstant(addDays(tourDate, lastDay.dayNumber - 1), startTime),
    lastDay.walkingMinutes,
  );
  return { startsAt, endsAt: endsAt > startsAt ? endsAt : endOfLastDay };
}
