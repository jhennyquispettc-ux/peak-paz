import type { WeatherForecast } from './types';

// Open-Meteo limita por IP y rechaza a los servidores compartidos como Render.
// Cuando la API no consigue el pronóstico, lo pide el navegador del visitante.
const API_URL = 'https://api.open-meteo.com/v1/forecast';
const FORECAST_DAYS = 7;
const TIMEOUT_MS = 8000;
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
];

interface OpenMeteoResponse {
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
  };
}

export async function fetchForecast(
  latitude: number,
  longitude: number,
): Promise<WeatherForecast> {
  const url = new URL(API_URL);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('daily', DAILY_FIELDS.join(','));
  url.searchParams.set('timezone', 'America/La_Paz');
  url.searchParams.set('forecast_days', String(FORECAST_DAYS));

  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { daily } = (await response.json()) as OpenMeteoResponse;
  return {
    source: url.hostname,
    days: daily.time.map((date, index) => ({
      date,
      weatherCode: daily.weather_code[index],
      temperatureMaxC: daily.temperature_2m_max[index],
      temperatureMinC: daily.temperature_2m_min[index],
      precipitationProbability:
        daily.precipitation_probability_max[index] ?? null,
    })),
  };
}
