import {
  InvalidItineraryStopError,
  InvalidStartWindowError,
  RouteNotReadyError,
} from './routes.errors.js';

export const MIN_ITINERARY_STOPS = 2;

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function assertStartWindow(from: string, to: string): void {
  if (toMinutes(from) >= toMinutes(to)) {
    throw new InvalidStartWindowError();
  }
}

export function assertCanPublish(itineraryStops: number): void {
  if (itineraryStops < MIN_ITINERARY_STOPS) {
    throw new RouteNotReadyError(MIN_ITINERARY_STOPS);
  }
}

export interface ItineraryFields {
  isItineraryStop?: boolean;
  stageOrder?: number | null;
  dayNumber?: number | null;
  minutesFromPrevious?: number | null;
}

export function assertItineraryFields(point: ItineraryFields): void {
  const fields = [point.stageOrder, point.dayNumber, point.minutesFromPrevious];
  const valid = point.isItineraryStop
    ? fields.every((value) => value !== null && value !== undefined)
    : fields.every((value) => value === null || value === undefined);
  if (!valid) throw new InvalidItineraryStopError();
}
