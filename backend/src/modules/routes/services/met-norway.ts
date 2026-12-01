import type { WeatherDayDto } from '../dto/weather.dto.js';

export const MET_NORWAY_URL =
  'https://api.met.no/weatherapi/locationforecast/2.0/complete';

const LA_PAZ_OFFSET_MS = 4 * 60 * 60 * 1000;
const DAY_STARTS = 6;
const DAY_ENDS = 18;
const KMH_PER_MS = 3.6;
const UNKNOWN_CODE = 3;

// Símbolos de MET Norway a códigos WMO, que son los que entiende la web.
const WMO_CODES: Record<string, number> = {
  clearsky: 0,
  fair: 1,
  partlycloudy: 2,
  cloudy: 3,
  fog: 45,
  lightrain: 61,
  rain: 63,
  heavyrain: 65,
  lightsleet: 71,
  sleet: 73,
  heavysleet: 75,
  lightsnow: 71,
  snow: 73,
  heavysnow: 75,
  lightrainshowers: 80,
  rainshowers: 81,
  heavyrainshowers: 82,
  lightsleetshowers: 85,
  sleetshowers: 85,
  heavysleetshowers: 86,
  lightsnowshowers: 85,
  snowshowers: 85,
  heavysnowshowers: 86,
};

interface Period {
  summary: { symbol_code: string };
  details?: { air_temperature_max?: number; air_temperature_min?: number };
}

export interface MetNorwayResponse {
  properties?: {
    timeseries: {
      time: string;
      data: {
        instant: { details: { air_temperature: number; wind_speed: number } };
        next_1_hours?: Period;
        next_6_hours?: Period;
      };
    }[];
  };
}

interface DaySummary {
  temperatures: number[];
  winds: number[];
  codes: number[];
  daytimeCodes: number[];
}

export function metNorwayDays(
  body: MetNorwayResponse,
  maxDays: number,
): WeatherDayDto[] {
  const days = new Map<string, DaySummary>();
  for (const { time, data } of body.properties?.timeseries ?? []) {
    const local = new Date(Date.parse(time) - LA_PAZ_OFFSET_MS);
    const date = local.toISOString().slice(0, 10);
    const hour = local.getUTCHours();
    const day = days.get(date) ?? {
      temperatures: [],
      winds: [],
      codes: [],
      daytimeCodes: [],
    };
    days.set(date, day);

    const { air_temperature: temperature, wind_speed: wind } =
      data.instant.details;
    day.temperatures.push(temperature);
    day.winds.push(wind);

    const extremes = data.next_6_hours?.details;
    if (hour + 6 <= 24) {
      for (const value of [
        extremes?.air_temperature_max,
        extremes?.air_temperature_min,
      ]) {
        if (value !== undefined) day.temperatures.push(value);
      }
    }

    const symbol = (data.next_6_hours ?? data.next_1_hours)?.summary
      .symbol_code;
    if (symbol) {
      const code = wmoCode(symbol);
      day.codes.push(code);
      if (hour >= DAY_STARTS && hour < DAY_ENDS) day.daytimeCodes.push(code);
    }
  }

  return [...days]
    .filter(([, day]) => day.codes.length > 0)
    .slice(0, maxDays)
    .map(([date, day]) => ({
      date,
      weatherCode: Math.max(
        ...(day.daytimeCodes.length ? day.daytimeCodes : day.codes),
      ),
      temperatureMaxC: Math.max(...day.temperatures),
      temperatureMinC: Math.min(...day.temperatures),
      precipitationProbability: null,
      windSpeedMaxKmh: Math.round(Math.max(...day.winds) * KMH_PER_MS * 10) / 10,
    }));
}

function wmoCode(symbol: string): number {
  if (symbol.includes('thunder')) return 95;
  return WMO_CODES[symbol.split('_')[0]] ?? UNKNOWN_CODE;
}
