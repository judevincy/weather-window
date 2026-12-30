import { PRESETS } from './weather/presets';
import type { Location } from './weather/types';

export const FRAMES = ['none', 'cottage', 'sash', 'modern'] as const;
export type Frame = (typeof FRAMES)[number];

export interface Settings {
  location: Location;
  unit: 'C' | 'F';
  volume: number;
  /** Whether sound was on last visit. Audio still waits for a click (autoplay policy). */
  sound: boolean;
  quality: 'low' | 'high';
  /** Follow the device compass on phones and tablets. */
  compass: boolean;
  scenery: string;
  frame: Frame;
  /** Turn the view slowly by itself. */
  autoPan: boolean;
  /** Move to the next scenery every few minutes. */
  cycle: boolean;
  /** Camera view: lens width set by pinching, degrees. Null uses the usual width. */
  cameraFov: number | null;
}

const KEY = 'weather-window:settings';

const validLocation = (l: Partial<Location> | undefined): l is Location =>
  !!l && Number.isFinite(l.lat) && Number.isFinite(l.lon) && Math.abs(l.lat!) <= 90 && Math.abs(l.lon!) <= 180 && typeof l.name === 'string';

function parse(q: URLSearchParams, prefix = ''): Location | undefined {
  const lat = q.get(`${prefix}lat`);
  const lon = q.get(`${prefix}lon`);
  if (!lat || !lon) return undefined;
  const name = (q.get(`${prefix}name`) ?? `${lat}, ${lon}`).slice(0, 60);
  const loc = { lat: Number(lat), lon: Number(lon), name };
  return validLocation(loc) ? loc : undefined;
}

/** `?lat=&lon=&name=` — overrides the saved location without overwriting it. */
const fromQuery = (): Location | undefined => parse(new URLSearchParams(location.search));

/**
 * `#home_lat=&home_lon=&home_name=` — set by the Home Assistant panel. It is the
 * starting place until the user picks another, and appears first in the presets.
 */
export const homeLocation = (): Location | undefined => parse(new URLSearchParams(location.hash.slice(1)), 'home_');

function stored(): Partial<Settings> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
  } catch {
    return {};
  }
}

export function loadSettings(): Settings {
  const s = stored();
  return {
    location: fromQuery() ?? (validLocation(s.location) ? s.location : (homeLocation() ?? PRESETS[0]!)),
    unit: s.unit === 'F' ? 'F' : 'C',
    volume: typeof s.volume === 'number' ? Math.min(1, Math.max(0, s.volume)) : 0.6,
    sound: s.sound === true,
    quality: s.quality === 'low' ? 'low' : 'high',
    compass: s.compass !== false,
    scenery: typeof s.scenery === 'string' ? s.scenery : 'alps',
    frame: FRAMES.includes(s.frame as Frame) ? (s.frame as Frame) : 'none',
    autoPan: s.autoPan === true,
    cycle: s.cycle === true,
    cameraFov: typeof s.cameraFov === 'number' ? Math.min(110, Math.max(35, s.cameraFov)) : null,
  };
}

export function saveSettings(patch: Partial<Settings>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...stored(), ...patch }));
  } catch {
    /* private mode */
  }
}

/** Once the user picks a place, stop the URL from overriding it on reload. */
export function clearQueryLocation(): void {
  const url = new URL(location.href);
  for (const k of ['lat', 'lon', 'name']) url.searchParams.delete(k);
  history.replaceState(null, '', url);
}
