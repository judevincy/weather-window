import { sunPosition } from '../astro';
import type { Forecast, Location, Sample } from './types';

const wave = (h: number, period: number, phase: number): number => 0.5 + 0.5 * Math.sin((h / period) * Math.PI * 2 + phase);
const pct = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 100);

/** Synthetic week used when Open-Meteo is unreachable: gently varied, with a passing front. */
export function demoForecast(loc: Location, now = Date.now()): Forecast {
  const start = Math.floor(now / 3_600_000) * 3_600_000 - 12 * 3_600_000;
  const times: number[] = [];
  const hours: Sample[] = [];
  const base = 22 - Math.abs(loc.lat) * 0.3;
  for (let h = 0; h < 168; h++) {
    const t = start + h * 3_600_000;
    const front = Math.max(0, wave(h, 61, 4.2) - 0.55) / 0.45;
    const low = pct(wave(h, 37, 1) * 0.45 + front * 0.7 - 0.08);
    const mid = pct(wave(h, 29, 3) * 0.5 + front * 0.6 - 0.1);
    const high = pct(wave(h, 23, 5) * 0.7);
    const rain = front > 0.45 ? Number(((front - 0.45) * 6).toFixed(1)) : 0;
    const temp = base + 4 * Math.sin((((t / 3_600_000 + loc.lon / 15) % 24) / 24) * Math.PI * 2 - 2.3) - front * 3;
    times.push(t);
    hours.push({
      temperature_2m: temp,
      apparent_temperature: temp - 1.5,
      relative_humidity_2m: Math.round(55 + front * 40),
      precipitation: rain,
      rain,
      snowfall: 0,
      weather_code: front > 0.9 ? 95 : rain > 0 ? 61 : low > 70 ? 3 : low + mid + high > 80 ? 2 : 0,
      cloud_cover: Math.max(low, mid, high),
      cloud_cover_low: low,
      cloud_cover_mid: mid,
      cloud_cover_high: high,
      visibility: Math.round(40_000 - front * 30_000),
      wind_speed_10m: 6 + wave(h, 31, 2) * 14 + front * 20,
      wind_direction_10m: (230 + 60 * Math.sin(h / 19) + 360) % 360,
      surface_pressure: 1018 - front * 18,
      is_day: sunPosition(t, loc.lat, loc.lon).alt > 0 ? 1 : 0,
    });
  }
  // Approximate local time from longitude (the sign in Etc/GMT names is inverted).
  const offset = Math.round(loc.lon / 15);
  const timezone = offset === 0 ? 'UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
  return { times, hours, current: null, timezone, fetchedAt: now };
}
