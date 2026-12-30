import { RAD, daysSinceJ2000, eclipticToEquatorial, localSiderealDeg, norm360, toHorizontal, type Horizontal } from './common';

export interface SunState extends Horizontal { lambda: number }

/** Low-precision solar position (Meeus / Astronomical Almanac), good to about 0.01°. */
export function sunPosition(ms: number, lat: number, lon: number): SunState {
  const d = daysSinceJ2000(ms);
  const g = norm360(357.529 + 0.98560028 * d) * RAD;
  const q = norm360(280.459 + 0.98564736 * d);
  const lambda = norm360(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eq = eclipticToEquatorial(lambda, 0, d);
  return { ...toHorizontal(eq, lat, localSiderealDeg(ms, lon)), lambda };
}
