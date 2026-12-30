import { BusyError, fetchForecast } from './client';
import { demoForecast } from './demo';
import type { Forecast, Location, Source } from './types';

export const CACHE_TTL = 15 * 60_000;
const STALE_LIMIT = 24 * 3_600_000;
const PREFIX = 'weather-window:wx:';
const BUSY_KEY = 'weather-window:busy-until';
const memory = new Map<string, Forecast>();

const keyFor = (l: Location): string => `${l.lat.toFixed(3)},${l.lon.toFixed(3)}`;

function read(key: string): Forecast | undefined {
  const hit = memory.get(key);
  if (hit) return hit;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const f = JSON.parse(raw) as Forecast;
    if (!Array.isArray(f.times) || !Array.isArray(f.hours)) return undefined;
    memory.set(key, f);
    return f;
  } catch {
    return undefined;
  }
}

function write(key: string, f: Forecast): void {
  memory.set(key, f);
  try {
    // Drop expired entries so the store does not grow without bound.
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIX)) continue;
      const old = JSON.parse(localStorage.getItem(k) ?? '{}') as Partial<Forecast>;
      if (Date.now() - (old.fetchedAt ?? 0) > STALE_LIMIT) localStorage.removeItem(k);
    }
    localStorage.setItem(PREFIX + key, JSON.stringify(f));
  } catch {
    /* quota or private mode: memory cache still works */
  }
}

let busyUntil = 0;

/** When requests may resume, or null. Stored so that reloading the page does not ask again. */
function busy(): number | null {
  let until = busyUntil;
  try {
    until = Math.max(until, Number(localStorage.getItem(BUSY_KEY)) || 0);
  } catch {
    /* private mode */
  }
  const left = until - Date.now();
  return left > 0 && left <= 3_600_000 ? until : null; // ignore nonsense from a changed clock
}

function setBusy(until: number): void {
  busyUntil = until;
  try {
    localStorage.setItem(BUSY_KEY, String(until));
  } catch {
    /* private mode */
  }
}

/** Fresh cache → network → stale cache → synthetic demo sky. Never throws. */
export async function loadForecast(loc: Location): Promise<{ forecast: Forecast; source: Source; busyUntil?: number | undefined }> {
  const key = keyFor(loc);
  const cached = read(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) return { forecast: cached, source: 'cache' };
  if (!busy()) {
    try {
      const forecast = await fetchForecast(loc);
      write(key, forecast);
      return { forecast, source: 'live' };
    } catch (err) {
      console.warn('Forecast request failed:', err);
      if (err instanceof BusyError) setBusy(Date.now() + err.waitMs);
    }
  }
  const wait = busy() ?? undefined;
  if (cached && Date.now() - cached.fetchedAt < STALE_LIMIT) return { forecast: cached, source: 'stale', busyUntil: wait };
  return { forecast: demoForecast(loc), source: 'demo', busyUntil: wait };
}
