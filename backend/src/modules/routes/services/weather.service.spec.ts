import { AppConfig } from '../../../config/app.config.js';
import { Route } from '../entities/route.entity.js';
import { WeatherUnavailableException } from '../exceptions/routes.exceptions.js';
import { WeatherService } from './weather.service.js';

const config = {
  weather: {
    apiUrl: 'https://weather.test/v1/forecast',
    timeoutMs: 1000,
    cacheMinutes: 30,
  },
  mail: { publicWebUrl: 'https://peak-paz.test' },
} as AppConfig;

const route = Object.assign(new Route(), {
  id: 'route-1',
  slug: 'choro-3-dias',
  startLatitude: -16.3315,
  startLongitude: -68.0381,
});

const openMeteoBody = {
  daily: {
    time: ['2026-11-10'],
    weather_code: [61],
    temperature_2m_max: [12.5],
    temperature_2m_min: [-1.2],
    precipitation_probability_max: [80],
    wind_speed_10m_max: [22.4],
  },
};

const step = (
  time: string,
  temperature: number,
  wind: number,
  symbol: string,
  max?: number,
  min?: number,
) => ({
  time,
  data: {
    instant: { details: { air_temperature: temperature, wind_speed: wind } },
    next_6_hours: {
      summary: { symbol_code: symbol },
      details: { air_temperature_max: max, air_temperature_min: min },
    },
  },
});

const metNorwayBody = {
  properties: {
    timeseries: [
      step('2026-11-10T12:00:00Z', 10, 2, 'fair_day', 14.2, 9.5),
      step('2026-11-10T18:00:00Z', 13, 5, 'lightrainshowers_day', 13.8, 8),
      step('2026-11-11T03:00:00Z', 2, 1, 'heavysnow', 3, -4),
      step('2026-11-11T12:00:00Z', 4, 3, 'cloudy', 7, 3.5),
      step('2026-11-12T12:00:00Z', 5, 3, 'rainandthunder', 6, 4),
    ],
  },
};

const isMetNorway = (input: unknown) => String(input).includes('api.met.no');

describe('WeatherService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps the daily forecast and caches it per route', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(openMeteoBody));
    const service = new WeatherService(config);

    const first = await service.forecast(route);
    await service.forecast(route);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = fetchMock.mock.calls[0][0] as URL;
    expect(calledUrl.searchParams.get('latitude')).toBe('-16.3315');
    expect(first.days).toEqual([
      {
        date: '2026-11-10',
        weatherCode: 61,
        temperatureMaxC: 12.5,
        temperatureMinC: -1.2,
        precipitationProbability: 80,
        windSpeedMaxKmh: 22.4,
      },
    ]);
  });

  it('uses MET Norway when Open-Meteo rejects the request', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input) =>
        Promise.resolve(
          isMetNorway(input)
            ? Response.json(metNorwayBody)
            : new Response('limit', { status: 429 }),
        ),
      );
    const service = new WeatherService(config);

    const forecast = await service.forecast(route);
    await service.forecast(route);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [URL, RequestInit];
    expect(url.searchParams.get('lat')).toBe('-16.3315');
    expect(new Headers(init.headers).get('user-agent')).toBe(
      'PeakPaz/1.0 https://peak-paz.test',
    );
    expect(forecast.source).toBe('api.met.no');
    expect(forecast.days).toEqual([
      {
        date: '2026-11-10',
        weatherCode: 80,
        temperatureMaxC: 14.2,
        temperatureMinC: 2,
        precipitationProbability: null,
        windSpeedMaxKmh: 18,
      },
      {
        date: '2026-11-11',
        weatherCode: 3,
        temperatureMaxC: 7,
        temperatureMinC: 3.5,
        precipitationProbability: null,
        windSpeedMaxKmh: 10.8,
      },
      {
        date: '2026-11-12',
        weatherCode: 95,
        temperatureMaxC: 6,
        temperatureMinC: 4,
        precipitationProbability: null,
        windSpeedMaxKmh: 10.8,
      },
    ]);
  });

  it('uses MET Norway when Open-Meteo does not answer in time', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) =>
      isMetNorway(input)
        ? Promise.resolve(Response.json(metNorwayBody))
        : Promise.reject(new DOMException('timeout', 'TimeoutError')),
    );

    const forecast = await new WeatherService(config).forecast(route);

    expect(forecast.source).toBe('api.met.no');
  });

  it('reports the service as unavailable when the provider fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('error', { status: 500 }),
    );
    const service = new WeatherService(config);

    await expect(service.forecast(route)).rejects.toThrow(
      WeatherUnavailableException,
    );
  });
});
