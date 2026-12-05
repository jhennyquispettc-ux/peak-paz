import type { AppLogger } from '../../../common/application/ports/app-logger.port.js';
import type { Route } from '../domain/route.js';
import { WeatherUnavailableError } from '../domain/routes.errors.js';
import type { WeatherDay } from '../domain/weather.js';
import type { WeatherProvider } from './ports/weather-provider.port.js';
import { WeatherService } from './weather.service.js';

const route = {
  id: 'route-1',
  slug: 'choro-3-dias',
  startLatitude: -16.3315,
  startLongitude: -68.0381,
} as Route;

const day: WeatherDay = {
  date: '2026-11-10',
  weatherCode: 61,
  temperatureMaxC: 12.5,
  temperatureMinC: -1.2,
  precipitationProbability: 80,
  windSpeedMaxKmh: 22.4,
};

function provider(
  name: string,
  source: string,
  fails = false,
): WeatherProvider & { fetch: ReturnType<typeof vi.fn> } {
  return {
    name,
    fetch: vi.fn(async () => {
      if (fails) throw new Error('HTTP 429');
      return { source, days: [day] };
    }),
  };
}

function build(primary: WeatherProvider, fallback: WeatherProvider) {
  let now = new Date('2026-11-10T12:00:00Z');
  const warn = vi.fn();
  const logger: AppLogger = { log: vi.fn(), warn, error: vi.fn() };
  const service = new WeatherService(
    primary,
    fallback,
    { cacheMinutes: 30 },
    { now: () => now },
    logger,
  );
  return {
    service,
    warn,
    advance: (minutes: number) => {
      now = new Date(now.getTime() + minutes * 60_000);
    },
  };
}

describe('WeatherService', () => {
  it('builds the forecast from the primary provider and caches it per route', async () => {
    const primary = provider('Open-Meteo', 'open-meteo.com');
    const fallback = provider('MET Norway', 'api.met.no');
    const { service } = build(primary, fallback);

    const first = await service.forecast(route);
    await service.forecast(route);

    expect(primary.fetch).toHaveBeenCalledTimes(1);
    expect(primary.fetch).toHaveBeenCalledWith(-16.3315, -68.0381);
    expect(fallback.fetch).not.toHaveBeenCalled();
    expect(first).toEqual({
      routeId: 'route-1',
      latitude: -16.3315,
      longitude: -68.0381,
      source: 'open-meteo.com',
      fetchedAt: '2026-11-10T12:00:00.000Z',
      days: [day],
    });
  });

  it('asks the provider again once the cache expires', async () => {
    const primary = provider('Open-Meteo', 'open-meteo.com');
    const { service, advance } = build(
      primary,
      provider('MET Norway', 'api.met.no'),
    );

    await service.forecast(route);
    advance(31);
    await service.forecast(route);

    expect(primary.fetch).toHaveBeenCalledTimes(2);
  });

  it('uses the fallback provider when the primary fails and logs the failure', async () => {
    const primary = provider('Open-Meteo', 'open-meteo.com', true);
    const fallback = provider('MET Norway', 'api.met.no');
    const { service, warn } = build(primary, fallback);

    const forecast = await service.forecast(route);
    await service.forecast(route);

    expect(forecast.source).toBe('api.met.no');
    expect(fallback.fetch).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'Open-Meteo request failed for route choro-3-dias: HTTP 429',
      WeatherService.name,
    );
  });

  it('reports the service as unavailable when both providers fail', async () => {
    const { service } = build(
      provider('Open-Meteo', 'open-meteo.com', true),
      provider('MET Norway', 'api.met.no', true),
    );

    await expect(service.forecast(route)).rejects.toThrow(
      WeatherUnavailableError,
    );
  });
});
