export interface Location { lat: number; lon: number; name: string }

/** Every numeric field requested from Open-Meteo (metric units). */
export const FIELDS = [
  'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'precipitation', 'rain', 'snowfall',
  'weather_code', 'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'visibility',
  'wind_speed_10m', 'wind_direction_10m', 'surface_pressure', 'is_day',
] as const;

export type Field = (typeof FIELDS)[number];
export type Sample = Record<Field, number>;

export interface Forecast {
  /** UTC epoch milliseconds, ascending, hourly. */
  times: number[];
  hours: Sample[];
  current: (Sample & { time: number }) | null;
  timezone: string;
  fetchedAt: number;
}

export type Source = 'live' | 'cache' | 'stale' | 'demo';

/** An interpolated moment, with code-derived effects already blended. */
export interface Conditions extends Sample {
  thunder: number; // 0..1
  time: number;
}
