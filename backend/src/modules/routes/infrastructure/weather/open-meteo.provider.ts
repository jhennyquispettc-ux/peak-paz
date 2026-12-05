import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../../config/app.config.js';
import type {
  WeatherProvider,
  WeatherProviderResult,
} from '../../application/ports/weather-provider.port.js';
import type { WeatherDay } from '../../domain/weather.js';
import { fetchJson } from './fetch-json.js';

const FORECAST_DAYS = 7;
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
  'wind_speed_10m_max',
];

interface OpenMeteoResponse {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: number[];
  };
}

@Injectable()
export class OpenMeteoProvider implements WeatherProvider {
  readonly name = 'Open-Meteo';

  constructor(private readonly config: AppConfig) {}

  async fetch(
    latitude: number,
    longitude: number,
  ): Promise<WeatherProviderResult> {
    const url = new URL(this.config.weather.apiUrl);
    url.searchParams.set('latitude', String(latitude));
    url.searchParams.set('longitude', String(longitude));
    url.searchParams.set('daily', DAILY_FIELDS.join(','));
    url.searchParams.set('timezone', 'America/La_Paz');
    url.searchParams.set('forecast_days', String(FORECAST_DAYS));

    const body = (await fetchJson(
      url,
      this.config.weather.timeoutMs,
    )) as OpenMeteoResponse;
    if (!body.daily) throw new Error('empty forecast');
    return { source: url.hostname, days: this.toDays(body.daily) };
  }

  private toDays(daily: NonNullable<OpenMeteoResponse['daily']>): WeatherDay[] {
    return daily.time.map((date, index) => ({
      date,
      weatherCode: daily.weather_code[index],
      temperatureMaxC: daily.temperature_2m_max[index],
      temperatureMinC: daily.temperature_2m_min[index],
      precipitationProbability:
        daily.precipitation_probability_max[index] ?? null,
      windSpeedMaxKmh: daily.wind_speed_10m_max[index],
    }));
  }
}
