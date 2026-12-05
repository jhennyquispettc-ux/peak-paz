import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import type { Route } from '../domain/route.js';
import { WeatherUnavailableError } from '../domain/routes.errors.js';
import type { WeatherForecast } from '../domain/weather.js';
import {
  FALLBACK_WEATHER_PROVIDER,
  PRIMARY_WEATHER_PROVIDER,
  WEATHER_CACHE_OPTIONS,
  type WeatherCacheOptions,
  type WeatherProvider,
} from './ports/weather-provider.port.js';

const MS_PER_MINUTE = 60_000;

interface CacheEntry {
  expiresAt: number;
  value: WeatherForecast;
}

@Injectable()
export class WeatherService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    @Inject(PRIMARY_WEATHER_PROVIDER)
    private readonly primary: WeatherProvider,
    @Inject(FALLBACK_WEATHER_PROVIDER)
    private readonly fallback: WeatherProvider,
    @Inject(WEATHER_CACHE_OPTIONS)
    private readonly options: WeatherCacheOptions,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async forecast(route: Route): Promise<WeatherForecast> {
    const now = this.clock.now().getTime();
    const cached = this.cache.get(route.id);
    if (cached && cached.expiresAt > now) return cached.value;

    const value = await this.fetchForecast(route);
    this.cache.set(route.id, {
      expiresAt: now + this.options.cacheMinutes * MS_PER_MINUTE,
      value,
    });
    return value;
  }

  private async fetchForecast(route: Route): Promise<WeatherForecast> {
    try {
      return await this.fromProvider(this.primary, route);
    } catch (error) {
      this.warn(this.primary, route, error);
    }
    try {
      return await this.fromProvider(this.fallback, route);
    } catch (error) {
      this.warn(this.fallback, route, error);
      throw new WeatherUnavailableError();
    }
  }

  private async fromProvider(
    provider: WeatherProvider,
    route: Route,
  ): Promise<WeatherForecast> {
    const { source, days } = await provider.fetch(
      route.startLatitude,
      route.startLongitude,
    );
    return {
      routeId: route.id,
      latitude: route.startLatitude,
      longitude: route.startLongitude,
      source,
      fetchedAt: this.clock.now().toISOString(),
      days,
    };
  }

  private warn(provider: WeatherProvider, route: Route, error: unknown): void {
    this.logger.warn(
      `${provider.name} request failed for route ${route.slug}: ${(error as Error).message}`,
      WeatherService.name,
    );
  }
}
