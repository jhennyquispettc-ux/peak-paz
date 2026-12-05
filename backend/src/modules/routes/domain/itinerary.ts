import type { Route, PointOfInterest } from './route.js';
import { toMinutes } from './route-rules.js';
import { StartTimeOutsideWindowError } from './routes.errors.js';
import type { PointOfInterestType } from './routes.enums.js';

const MINUTES_PER_DAY = 24 * 60;

export interface ItineraryStop {
  stageOrder: number;
  dayNumber: number;
  type: PointOfInterestType;
  nameEs: string;
  nameEn: string;
  minutesFromPrevious: number;
  arrivalTime: string;
  isOvernight: boolean;
}

export interface ItineraryDay {
  dayNumber: number;
  startTime: string;
  endTime: string;
  walkingMinutes: number;
}

export interface Itinerary {
  routeId: string;
  startTime: string;
  suggestedStartFrom: string;
  suggestedStartTo: string;
  days: ItineraryDay[];
  stops: ItineraryStop[];
}

export type ItineraryRoute = Pick<
  Route,
  'id' | 'startTimeFrom' | 'startTimeTo'
>;

export function toClock(totalMinutes: number): string {
  const minutesOfDay =
    ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function buildItinerary(
  route: ItineraryRoute,
  points: PointOfInterest[],
  requestedStart?: string,
): Itinerary {
  const windowFrom = route.startTimeFrom.slice(0, 5);
  const windowTo = route.startTimeTo.slice(0, 5);
  const startTime = requestedStart ?? windowFrom;
  const start = toMinutes(startTime);

  if (start < toMinutes(windowFrom) || start > toMinutes(windowTo)) {
    throw new StartTimeOutsideWindowError(windowFrom, windowTo);
  }

  const stops = points
    .filter((point) => point.isItineraryStop)
    .sort((a, b) => (a.stageOrder ?? 0) - (b.stageOrder ?? 0));

  const itineraryStops: ItineraryStop[] = [];
  const days = new Map<number, ItineraryDay>();
  let clock = start;
  let currentDay: number | null = null;

  for (const stop of stops) {
    const dayNumber = stop.dayNumber ?? 1;
    if (dayNumber !== currentDay) {
      currentDay = dayNumber;
      clock = start;
    }
    const minutesFromPrevious = stop.minutesFromPrevious ?? 0;
    clock += minutesFromPrevious;

    itineraryStops.push({
      stageOrder: stop.stageOrder ?? 0,
      dayNumber,
      type: stop.type,
      nameEs: stop.nameEs,
      nameEn: stop.nameEn,
      minutesFromPrevious,
      arrivalTime: toClock(clock),
      isOvernight: stop.isOvernight,
    });

    days.set(dayNumber, {
      dayNumber,
      startTime,
      endTime: toClock(clock),
      walkingMinutes: clock - start,
    });
  }

  return {
    routeId: route.id,
    startTime,
    suggestedStartFrom: windowFrom,
    suggestedStartTo: windowTo,
    days: [...days.values()],
    stops: itineraryStops,
  };
}
