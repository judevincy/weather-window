import { RAD, clamp, direction, moonPosition, sunPosition, worldToEquatorial, localSiderealDeg, type MoonState, type SunState } from '../astro';
import type { Conditions, Location } from '../weather/types';

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Direct sunlight colour after atmospheric extinction (mirrors TAU_R + TAU_M in common.glsl). */
function sunColor(altDeg: number): [number, number, number] {
  const a = Math.max(altDeg, 0);
  const mass = 1 / (Math.sin(a * RAD) + 0.50572 * Math.pow(a + 6.07995, -1.6364));
  const fade = smoothstep(-4, 2, altDeg);
  return [0.046, 0.108, 0.265].map((tau) => Math.exp(-(tau + 0.025) * mass * 0.42) * fade) as [number, number, number];
}

const greyed = (c: [number, number, number], amount: number): [number, number, number] => {
  const lum = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  return c.map((v) => v + (lum - v) * amount) as [number, number, number];
};

export interface Scene {
  sun: SunState;
  moon: MoonState;
  sunDir: [number, number, number];
  moonDir: [number, number, number];
  toEquatorial: Float32Array;
  sunLight: [number, number, number];
  sunLightHigh: [number, number, number];
  cover: [number, number, number];
  overcast: number;
  storm: number;
  haze: number;
  starVis: number;
  moonLight: number;
  rays: number;
  rain: number;
  snow: number;
}

/** Turns weather + time + place into the physical quantities the shaders consume. */
export function deriveScene(c: Conditions, loc: Location): Scene {
  const sun = sunPosition(c.time, loc.lat, loc.lon);
  const moon = moonPosition(c.time, loc.lat, loc.lon, sun);
  const low = c.cloud_cover_low / 100;
  const mid = c.cloud_cover_mid / 100;
  const high = c.cloud_cover_high / 100;

  const overcast = smoothstep(0.55, 1, 1 - (1 - low) * (1 - mid * 0.75) * (1 - high * 0.2));
  const poorVis = clamp((30_000 - c.visibility) / 29_500, 0, 1);
  const humid = clamp((c.relative_humidity_2m - 65) / 35, 0, 1);
  const haze = clamp(Math.pow(poorVis, 2.2) * 0.95 + humid * 0.18 + 0.04, 0, 1);
  const storm = clamp(c.thunder + c.precipitation / 10, 0, 1);

  // "rain" excludes showers, so fall back to total precipitation when it is not snowing.
  const liquid = c.snowfall > 0.01 ? c.rain : Math.max(c.rain, c.precipitation);
  const rain = liquid > 0.02 ? clamp(Math.sqrt(liquid / 6), 0.12, 1) : 0;
  const snow = c.snowfall > 0.01 ? clamp(Math.sqrt(c.snowfall / 2), 0.15, 1) : 0;

  const moonLight = smoothstep(-2, 12, moon.alt) * moon.illumination;
  const dark = 1 - smoothstep(-15, -5, sun.alt);
  const starVis = dark * (1 - 0.45 * moonLight) * (1 - haze * 0.8);
  const broken = 4 * Math.max(low, mid) * (1 - Math.max(low, mid));
  const rays = smoothstep(-2, 3, sun.alt) * (1 - smoothstep(14, 32, sun.alt)) * broken * (1 - overcast);

  return {
    sun,
    moon,
    sunDir: direction(sun),
    moonDir: direction(moon),
    toEquatorial: worldToEquatorial(loc.lat, localSiderealDeg(c.time, loc.lon)),
    // A thick deck filters out the colour of a low sun.
    sunLight: greyed(sunColor(sun.alt), overcast),
    sunLightHigh: greyed(sunColor(sun.alt + 5), overcast * 0.6),
    cover: [low, mid, high],
    overcast,
    storm,
    haze,
    starVis,
    moonLight,
    rays,
    rain,
    snow,
  };
}
