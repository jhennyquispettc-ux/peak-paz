export interface WeatherDay {
  date: string;
  weatherCode: number;
  temperatureMaxC: number;
  temperatureMinC: number;
  precipitationProbability: number | null;
  windSpeedMaxKmh: number;
}

export interface WeatherForecast {
  routeId: string;
  latitude: number;
  longitude: number;
  source: string;
  fetchedAt: string;
  days: WeatherDay[];
}
