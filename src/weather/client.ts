import { FIELDS, type Forecast, type Location, type Sample } from './types';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 10_000;

/** Used when the API returns null for a field (e.g. visibility in some models). */
export const DEFAULTS: Sample = {
  temperature_2m: 10, apparent_temperature: 10, relative_humidity_2m: 60, precipitation: 0, rain: 0, snowfall: 0,
  weather_code: 0, cloud_cover: 0, cloud_cover_low: 0, cloud_cover_mid: 0, cloud_cover_high: 0, visibility: 30_000,
  wind_speed_10m: 5, wind_direction_10m: 270, surface_pressure: 1013, is_day: 1,
};

type Raw = Record<string, unknown>;

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function toSample(get: (field: string) => unknown): Sample {
  const s = { ...DEFAULTS };
  for (const f of FIELDS) s[f] = num(get(f), DEFAULTS[f]);
  return s;
}

export function parseForecast(json: unknown, now = Date.now()): Forecast {
  const data = json as { hourly?: Raw; current?: Raw; timezone?: string };
  const hourly = data.hourly;
  const time = hourly?.time;
  if (!hourly || !Array.isArray(time) || time.length < 2) throw new Error('Unexpected forecast response');

  const hours = time.map((_, i) => toSample((f) => (hourly[f] as unknown[] | undefined)?.[i]));
  const cur = data.current;
  return {
    times: time.map((t) => Number(t) * 1000),
    hours,
    current: cur ? { ...toSample((f) => cur[f]), time: num(cur.time, now / 1000) * 1000 } : null,
    timezone: data.timezone ?? 'UTC',
    fetchedAt: now,
  };
}

/** The service refused because this network has used up its free requests. */
export class BusyError extends Error {
  constructor(readonly waitMs: number) {
    super('HTTP 429');
  }
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (res.status === 429) {
    const { reason } = (await res.json().catch(() => ({}))) as { reason?: string };
    throw new BusyError(/minute/i.test(reason ?? '') ? 2 * 60_000 : 60 * 60_000);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchForecast(loc: Location): Promise<Forecast> {
  const fields = FIELDS.join(',');
  const params = new URLSearchParams({
    latitude: loc.lat.toFixed(4),
    longitude: loc.lon.toFixed(4),
    current: fields,
    hourly: fields,
    forecast_days: '7',
    timeformat: 'unixtime',
    timezone: 'auto',
  });
  return parseForecast(await getJson(`${FORECAST_URL}?${params}`));
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<(Location & { detail: string })[]> {
  const params = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
  const data = (await getJson(`${GEOCODE_URL}?${params}`, signal)) as {
    results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[];
  };
  return (data.results ?? []).map((r) => ({
    name: r.name,
    lat: r.latitude,
    lon: r.longitude,
    detail: [r.admin1, r.country].filter(Boolean).join(', '),
  }));
}
