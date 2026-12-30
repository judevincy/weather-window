export const RAD = Math.PI / 180;
export const DEG = 180 / Math.PI;

export const norm360 = (d: number): number => ((d % 360) + 360) % 360;
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** Days since J2000.0 (2000-01-01 12:00 UTC). */
export const daysSinceJ2000 = (ms: number): number => ms / 86_400_000 + 2440587.5 - 2451545.0;

/** Local mean sidereal time in degrees; lon is east-positive. */
export const localSiderealDeg = (ms: number, lon: number): number =>
  norm360(280.46061837 + 360.98564736629 * daysSinceJ2000(ms) + lon);

export interface Equatorial { ra: number; dec: number } // degrees
export interface Horizontal { az: number; alt: number } // degrees, az clockwise from north

export function eclipticToEquatorial(lambda: number, beta: number, d: number): Equatorial {
  const e = (23.439291 - 3.56e-7 * d) * RAD;
  const l = lambda * RAD;
  const b = beta * RAD;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  return { ra: norm360(ra * DEG), dec: dec * DEG };
}

export function toHorizontal(eq: Equatorial, lat: number, lstDeg: number): Horizontal {
  const H = (lstDeg - eq.ra) * RAD;
  const phi = lat * RAD;
  const dec = eq.dec * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(H) * Math.sin(phi));
  return { az: norm360(az * DEG), alt: alt * DEG };
}

/** Unit vector in world space: x = east, y = up, z = north. */
export function direction(h: Horizontal): [number, number, number] {
  const a = h.az * RAD;
  const e = h.alt * RAD;
  return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
}

/**
 * Column-major 3x3 matrix taking a world direction (east, up, north) to
 * equatorial coordinates (x → RA 0h, y → RA 6h, z → north celestial pole).
 */
export function worldToEquatorial(lat: number, lstDeg: number): Float32Array {
  const phi = lat * RAD;
  const t = lstDeg * RAD;
  const sp = Math.sin(phi), cp = Math.cos(phi), st = Math.sin(t), ct = Math.cos(t);
  const east = [-st, ct, 0];
  const up = [cp * ct, cp * st, sp];
  const north = [-sp * ct, -sp * st, cp];
  return new Float32Array([...east, ...up, ...north]);
}
