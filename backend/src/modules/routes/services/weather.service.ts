import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../../config/app.config.js';
import { WeatherDayDto, WeatherForecastDto } from '../dto/weather.dto.js';
import { Route } from '../entities/route.entity.js';
import { WeatherUnavailableException } from '../exceptions/routes.exceptions.js';
import {
  MET_NORWAY_URL,
  metNorwayDays,
  type MetNorwayResponse,
} from './met-norway.js';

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

interface CacheEntry {
  expiresAt: number;
  value: WeatherForecastDto;
}

@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly config: AppConfig) {}

  async forecast(route: Route): Promise<WeatherForecastDto> {
    const cached = this.cache.get(route.id);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const value = await this.fetchForecast(route);
    this.cache.set(route.id, {
      expiresAt: Date.now() + this.config.weather.cacheMinutes * 60_000,
      value,
    });
    return value;
  }

  private async fetchForecast(route: Route): Promise<WeatherForecastDto> {
    try {
      return await this.fetchOpenMeteo(route);
    } catch (error) {
      this.warn('Open-Meteo', route, error);
    }
    try {
      return await this.fetchMetNorway(route);
    } catch (error) {
      this.warn('MET Norway', route, error);
      throw new WeatherUnavailableException();
    }
  }

  private async fetchOpenMeteo(route: Route): Promise<WeatherForecastDto> {
    const url = new URL(this.config.weather.apiUrl);
    url.searchParams.set('latitude', String(route.startLatitude));
    url.searchParams.set('longitude', String(route.startLongitude));
    url.searchParams.set('daily', DAILY_FIELDS.join(','));
    url.searchParams.set('timezone', 'America/La_Paz');
    url.searchParams.set('forecast_days', String(FORECAST_DAYS));

    const body = (await this.request(url)) as OpenMeteoResponse;
    if (!body.daily) throw new Error('empty forecast');
    return this.toForecast(route, url, this.toDays(body.daily));
  }

  // MET Norway limita por aplicación y exige identificarla en cada petición.
  private async fetchMetNorway(route: Route): Promise<WeatherForecastDto> {
    const url = new URL(MET_NORWAY_URL);
    url.searchParams.set('lat', route.startLatitude.toFixed(4));
    url.searchParams.set('lon', route.startLongitude.toFixed(4));

    const body = (await this.request(url, {
      'User-Agent': `PeakPaz/1.0 ${this.config.mail.publicWebUrl}`,
    })) as MetNorwayResponse;
    const days = metNorwayDays(body, FORECAST_DAYS);
    if (days.length === 0) throw new Error('empty forecast');
    return this.toForecast(route, url, days);
  }

  private async request(
    url: URL,
    headers?: Record<string, string>,
  ): Promise<unknown> {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(this.config.weather.timeoutMs),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  private warn(provider: string, route: Route, error: unknown): void {
    this.logger.warn(
      `${provider} request failed for route ${route.slug}: ${(error as Error).message}`,
    );
  }

  private toForecast(
    route: Route,
    url: URL,
    days: WeatherDayDto[],
  ): WeatherForecastDto {
    return {
      routeId: route.id,
      latitude: route.startLatitude,
      longitude: route.startLongitude,
      source: url.hostname,
      fetchedAt: new Date().toISOString(),
      days,
    };
  }

  private toDays(
    daily: NonNullable<OpenMeteoResponse['daily']>,
  ): WeatherDayDto[] {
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
