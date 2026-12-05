import type { WeatherDay } from '../../domain/weather.js';

export interface WeatherProviderResult {
  source: string;
  days: WeatherDay[];
}

export interface WeatherProvider {
  readonly name: string;
  fetch(latitude: number, longitude: number): Promise<WeatherProviderResult>;
}

export interface WeatherCacheOptions {
  cacheMinutes: number;
}

export const PRIMARY_WEATHER_PROVIDER = Symbol('PRIMARY_WEATHER_PROVIDER');
export const FALLBACK_WEATHER_PROVIDER = Symbol('FALLBACK_WEATHER_PROVIDER');
export const WEATHER_CACHE_OPTIONS = Symbol('WEATHER_CACHE_OPTIONS');
