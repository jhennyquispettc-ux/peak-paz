import {
  assertCanPublish,
  assertItineraryFields,
  assertStartWindow,
  slugify,
} from './route-rules.js';
import {
  InvalidItineraryStopError,
  InvalidStartWindowError,
  RouteNotReadyError,
} from './routes.errors.js';

describe('route rules', () => {
  it('builds a slug without accents or symbols', () => {
    expect(slugify('Cordillera Real: Día 1 y 2')).toBe(
      'cordillera-real-dia-1-y-2',
    );
  });

  it('requires the start window to open before it closes', () => {
    expect(() => assertStartWindow('06:00:00', '08:00:00')).not.toThrow();
    expect(() => assertStartWindow('08:00', '08:00')).toThrow(
      InvalidStartWindowError,
    );
  });

  it('requires at least two itinerary stops to publish', () => {
    expect(() => assertCanPublish(2)).not.toThrow();
    expect(() => assertCanPublish(1)).toThrow(RouteNotReadyError);
  });

  it('requires itinerary data on stops and none on other points', () => {
    expect(() =>
      assertItineraryFields({
        isItineraryStop: true,
        stageOrder: 1,
        dayNumber: 1,
        minutesFromPrevious: 0,
      }),
    ).not.toThrow();
    expect(() =>
      assertItineraryFields({ isItineraryStop: false }),
    ).not.toThrow();
    expect(() => assertItineraryFields({ isItineraryStop: true })).toThrow(
      InvalidItineraryStopError,
    );
    expect(() =>
      assertItineraryFields({ isItineraryStop: false, stageOrder: 1 }),
    ).toThrow(InvalidItineraryStopError);
  });
});
