import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../../config/app.config.js';
import type {
  WeatherProvider,
  WeatherProviderResult,
} from '../../application/ports/weather-provider.port.js';
import { fetchJson } from './fetch-json.js';
import {
  MET_NORWAY_URL,
  metNorwayDays,
  type MetNorwayResponse,
} from './met-norway.js';

const FORECAST_DAYS = 7;

@Injectable()
export class MetNorwayProvider implements WeatherProvider {
  readonly name = 'MET Norway';

  constructor(private readonly config: AppConfig) {}

  async fetch(
    latitude: number,
    longitude: number,
  ): Promise<WeatherProviderResult> {
    const url = new URL(MET_NORWAY_URL);
    url.searchParams.set('lat', latitude.toFixed(4));
    url.searchParams.set('lon', longitude.toFixed(4));

    const body = (await fetchJson(url, this.config.weather.timeoutMs, {
      'User-Agent': `PeakPaz/1.0 ${this.config.mail.publicWebUrl}`,
    })) as MetNorwayResponse;
    const days = metNorwayDays(body, FORECAST_DAYS);
    if (days.length === 0) throw new Error('empty forecast');
    return { source: url.hostname, days };
  }
}
