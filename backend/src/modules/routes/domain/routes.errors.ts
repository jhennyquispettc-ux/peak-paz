import { DomainError } from '../../../common/domain/domain-error.js';

export class RouteNotFoundError extends DomainError {
  constructor() {
    super('ROUTE_NOT_FOUND', 'Route not found.');
  }
}

export class PointOfInterestNotFoundError extends DomainError {
  constructor() {
    super(
      'POINT_OF_INTEREST_NOT_FOUND',
      'Point of interest not found in this route.',
    );
  }
}

export class GearRecommendationNotFoundError extends DomainError {
  constructor() {
    super(
      'GEAR_RECOMMENDATION_NOT_FOUND',
      'Gear recommendation not found in this route.',
    );
  }
}

export class RoutePhotoNotFoundError extends DomainError {
  constructor() {
    super('ROUTE_PHOTO_NOT_FOUND', 'Photo not found in this route.');
  }
}

export class SpeciesNotFoundError extends DomainError {
  constructor() {
    super('SPECIES_NOT_FOUND', 'Species not found.');
  }
}

export class RouteNotReadyError extends DomainError {
  constructor(minStops: number) {
    super(
      'ROUTE_NOT_READY',
      `A route needs at least ${minStops} itinerary stops before it can be published.`,
    );
  }
}

export class InvalidStartWindowError extends DomainError {
  constructor() {
    super(
      'INVALID_START_WINDOW',
      'startTimeFrom must be earlier than startTimeTo.',
    );
  }
}

export class StartTimeOutsideWindowError extends DomainError {
  constructor(from: string, to: string) {
    super(
      'START_TIME_OUTSIDE_WINDOW',
      `The start time must be between ${from} and ${to}.`,
    );
  }
}

export class InvalidItineraryStopError extends DomainError {
  constructor() {
    super(
      'INVALID_ITINERARY_STOP',
      'An itinerary stop needs stageOrder, dayNumber and minutesFromPrevious. Other points must leave them empty.',
    );
  }
}

export class GpxFileRequiredError extends DomainError {
  constructor() {
    super('GPX_FILE_REQUIRED', 'Send the GPX file in the "file" field.');
  }
}

export class InvalidGpxError extends DomainError {
  constructor(reason: string) {
    super('INVALID_GPX', reason);
  }
}

export class WeatherUnavailableError extends DomainError {
  constructor() {
    super(
      'WEATHER_UNAVAILABLE',
      'The weather forecast is not available right now.',
    );
  }
}
