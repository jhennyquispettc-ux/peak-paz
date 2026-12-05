import { AppConfig } from '../../../../config/app.config.js';
import { MetNorwayProvider } from './met-norway.provider.js';
import { OpenMeteoProvider } from './open-meteo.provider.js';

const config = {
  weather: {
    apiUrl: 'https://weather.test/v1/forecast',
    timeoutMs: 1000,
    cacheMinutes: 30,
  },
  mail: { publicWebUrl: 'https://peak-paz.test' },
} as AppConfig;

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

describe('weather providers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps the Open-Meteo daily forecast', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(openMeteoBody));

    const result = await new OpenMeteoProvider(config).fetch(
      -16.3315,
      -68.0381,
    );

    const calledUrl = fetchMock.mock.calls[0][0] as URL;
    expect(calledUrl.searchParams.get('latitude')).toBe('-16.3315');
    expect(calledUrl.searchParams.get('forecast_days')).toBe('7');
    expect(result.source).toBe('weather.test');
    expect(result.days).toEqual([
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

  it('rejects an Open-Meteo answer without daily data', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}));
    await expect(
      new OpenMeteoProvider(config).fetch(-16.3315, -68.0381),
    ).rejects.toThrow('empty forecast');
  });

  it('rejects an Open-Meteo answer that is not successful', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('limit', { status: 429 }),
    );
    await expect(
      new OpenMeteoProvider(config).fetch(-16.3315, -68.0381),
    ).rejects.toThrow('HTTP 429');
  });

  it('maps MET Norway and identifies the application', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(metNorwayBody));

    const result = await new MetNorwayProvider(config).fetch(
      -16.3315,
      -68.0381,
    );

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.searchParams.get('lat')).toBe('-16.3315');
    expect(new Headers(init.headers).get('user-agent')).toBe(
      'PeakPaz/1.0 https://peak-paz.test',
    );
    expect(result.source).toBe('api.met.no');
    expect(result.days).toEqual([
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
});
