import { DEG, RAD, clamp, daysSinceJ2000, eclipticToEquatorial, localSiderealDeg, norm360, toHorizontal, type Horizontal } from './common';
import type { SunState } from './sun';

export interface MoonState extends Horizontal {
  /** Illuminated fraction, 0 (new) to 1 (full). */
  illumination: number;
  /** Sun–Moon–Earth angle in degrees: 0 = full, 180 = new. */
  phaseAngle: number;
  waxing: boolean;
}

/** Truncated Meeus lunar theory (main periodic terms), good to a few tenths of a degree. */
export function moonPosition(ms: number, lat: number, lon: number, sun: SunState): MoonState {
  const d = daysSinceJ2000(ms);
  const L = norm360(218.316 + 13.176396 * d);
  const M = norm360(134.963 + 13.064993 * d) * RAD; // moon mean anomaly
  const Ms = norm360(357.529 + 0.98560028 * d) * RAD; // sun mean anomaly
  const D = norm360(297.85 + 12.190749 * d) * RAD; // mean elongation
  const F = norm360(93.272 + 13.22935 * d) * RAD; // argument of latitude

  const lambda = norm360(
    L +
      6.289 * Math.sin(M) +
      1.274 * Math.sin(2 * D - M) +
      0.658 * Math.sin(2 * D) +
      0.214 * Math.sin(2 * M) -
      0.186 * Math.sin(Ms) -
      0.114 * Math.sin(2 * F) +
      0.059 * Math.sin(2 * D - 2 * M) +
      0.057 * Math.sin(2 * D - Ms - M) +
      0.053 * Math.sin(2 * D + M) +
      0.046 * Math.sin(2 * D - Ms),
  );
  const beta =
    5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F);
  const parallax = 0.9508 + 0.0518 * Math.cos(M) + 0.0095 * Math.cos(2 * D - M) + 0.0078 * Math.cos(2 * D);

  const h = toHorizontal(eclipticToEquatorial(lambda, beta, d), lat, localSiderealDeg(ms, lon));
  // Topocentric correction: the observer sits on the surface, not at Earth's centre.
  const alt = h.alt - parallax * Math.cos(h.alt * RAD);

  const cosElong = clamp(Math.cos(beta * RAD) * Math.cos((lambda - sun.lambda) * RAD), -1, 1);
  const elong = Math.acos(cosElong) * DEG;
  const phaseAngle = 180 - elong;
  return {
    az: h.az,
    alt,
    phaseAngle,
    illumination: (1 + Math.cos(phaseAngle * RAD)) / 2,
    waxing: norm360(lambda - sun.lambda) < 180,
  };
}
