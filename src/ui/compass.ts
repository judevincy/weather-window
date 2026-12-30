/**
 * Phone and tablet compass: the view follows the direction the back of the device
 * faces. Browsers only deliver orientation events on secure (https) pages.
 */

const RAD = Math.PI / 180;

interface OrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number; // iOS
}

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied' | 'prompt'> };

export type Vec3 = [number, number, number];

/** Where the back of the device looks, in world space (x = east, y = up, z = north). */
export interface Pose { right: Vec3; up: Vec3; forward: Vec3 }

/** Screen axes and viewing direction from W3C orientation angles, in degrees. */
export function poseFrom(alpha: number, beta: number, gamma: number, screenAngle: number): Pose {
  const [ca, sa] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)];
  const [cb, sb] = [Math.cos(beta * RAD), Math.sin(beta * RAD)];
  const [cg, sg] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  const [cs, ss] = [Math.cos(screenAngle * RAD), Math.sin(screenAngle * RAD)];
  // Device axes in world space.
  const x: Vec3 = [ca * cg - sa * sb * sg, -cb * sg, sa * cg + ca * sb * sg];
  const y: Vec3 = [-sa * cb, sb, ca * cb];
  const mix = (kx: number, ky: number): Vec3 => [x[0] * kx + y[0] * ky, x[1] * kx + y[1] * ky, x[2] * kx + y[2] * ky];
  return {
    right: mix(cs, -ss),
    up: mix(ss, cs),
    forward: [-(ca * sg + sa * sb * cg), -cb * cg, -(sa * sg - ca * sb * cg)],
  };
}

/**
 * Compass bearing in degrees. Adds the horizontal parts of "out of the back" (dominant
 * when held upright) and "top of the screen" (dominant when held flat), so it stays
 * steady at any tilt. Null if neither is meaningful.
 */
export function headingOf({ up, forward }: Pose): number | null {
  const east = forward[0] + up[0];
  const north = forward[2] + up[2];
  if (Math.hypot(east, north) < 0.2) return null;
  return (Math.atan2(east, north) / RAD + 360) % 360;
}

/** True for touch-first devices that expose orientation events. */
export const hasCompass = (): boolean => 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;

const wrap180 = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180;

const SETTLE_MS = 2000; // follow the compass closely at first
const FOLLOW_S = 8; // then only slowly, so a magnetic disturbance barely shows
const MAX_DRIFT = 0.5; // degrees per second
const SWING = 15; // degrees of disagreement worth telling the user about

/**
 * The gyroscope gives smooth motion but has no idea where north is; the compass knows
 * north but swings near metal and magnets. So the gyroscope moves the view and the
 * compass only steers it, slowly.
 */
export class Compass {
  active = false;
  /** Latest bearing, or null until the sensor reports. */
  heading: number | null = null;
  pose: Pose | null = null;
  /** Ignore the compass and trust the gyroscope: set once the user has lined the view up. */
  hold = false;
  /** Called at most once a minute, when the compass stops agreeing with the gyroscope. */
  onSwing: (() => void) | null = null;

  /** Added to the free-running alpha to make it a true bearing. */
  private offset: number | null = null;
  private free: { alpha: number; heading: number | null; at: number } | null = null;
  private settledAt: number | null = null;
  private trackedAt = 0;
  private swingSince: number | null = null;
  private warnedAt = -Infinity;

  private track(measured: number, reliable: boolean): void {
    const now = performance.now();
    const dt = Math.min(0.2, (now - this.trackedAt) / 1000);
    this.trackedAt = now;
    if (this.offset === null) this.offset = measured;
    if (!reliable || this.hold) {
      this.swingSince = null;
      return;
    }
    this.settledAt ??= now + SETTLE_MS;
    const error = wrap180(measured - this.offset);
    if (now < this.settledAt) {
      this.offset += error * (1 - Math.exp(-dt / 0.3));
      return;
    }
    const step = error * (1 - Math.exp(-dt / FOLLOW_S));
    this.offset += Math.max(-MAX_DRIFT * dt, Math.min(MAX_DRIFT * dt, step));

    if (Math.abs(error) < SWING) this.swingSince = null;
    else this.swingSince ??= now;
    if (this.swingSince !== null && now - this.swingSince > 1500 && now - this.warnedAt > 60_000) {
      this.warnedAt = now;
      this.onSwing?.();
    }
  }

  private listener = (event: Event): void => {
    const e = event as OrientationEvent;
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const angle = screen.orientation?.angle ?? 0;
    const now = performance.now();
    let alpha = e.alpha;
    if (typeof e.webkitCompassHeading === 'number') {
      // iOS reports where the top edge points, which is meaningless near upright.
      if (e.webkitCompassHeading >= 0) this.track(360 - e.webkitCompassHeading - alpha, Math.abs(e.beta) < 65);
      if (this.offset === null) return;
      alpha += this.offset;
    } else if (e.absolute) {
      if (this.free && now - this.free.at < 500) {
        const north = headingOf(poseFrom(alpha, e.beta, e.gamma, angle));
        if (north !== null && this.free.heading !== null) this.track(this.free.heading - north, true);
        return; // the gyroscope reading draws the view
      }
    } else {
      this.free = { alpha, heading: headingOf(poseFrom(alpha, e.beta, e.gamma, angle)), at: now };
      if (this.offset === null) return; // no north yet
      alpha += this.offset;
    }
    this.pose = poseFrom(alpha, e.beta, e.gamma, angle);
    this.heading = headingOf(this.pose) ?? this.heading;
  };

  /**
   * 'ask-on-tap' means the browser wants permission and has not shown a prompt yet, so
   * calling again from a tap can succeed. Throws where asking without a tap is an error.
   */
  async start(): Promise<'on' | 'ask-on-tap' | 'refused'> {
    const api = window.DeviceOrientationEvent as unknown as PermissionApi;
    const answer = api.requestPermission ? await api.requestPermission() : 'granted';
    if (answer !== 'granted') return answer === 'denied' ? 'refused' : 'ask-on-tap';
    if (!this.active) {
      this.active = true;
      window.addEventListener('deviceorientationabsolute', this.listener);
      window.addEventListener('deviceorientation', this.listener);
    }
    return 'on';
  }

  stop(): void {
    this.active = false;
    this.heading = this.pose = this.offset = this.free = this.settledAt = this.swingSince = null;
    this.hold = false;
    window.removeEventListener('deviceorientationabsolute', this.listener);
    window.removeEventListener('deviceorientation', this.listener);
  }
}
