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

export class Compass {
  active = false;
  /** Latest bearing, or null until the sensor reports. */
  heading: number | null = null;
  pose: Pose | null = null;
  /** iOS: difference between its free-running angle and true compass bearings. */
  private offset: number | null = null;

  private listener = (event: Event): void => {
    const e = event as OrientationEvent;
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    let alpha = e.alpha;
    if (typeof e.webkitCompassHeading === 'number') {
      // iOS reports where the top edge points, which is meaningless near upright, so
      // learn the offset while the phone is tilted and rely on the gyroscope after that.
      if (this.offset === null || Math.abs(e.beta) < 65) {
        const measured = 360 - e.webkitCompassHeading - alpha;
        const change = (((measured - (this.offset ?? measured)) % 360) + 540) % 360 - 180;
        this.offset = (this.offset ?? measured) + change * 0.1;
      }
      alpha += this.offset;
    } else if (!e.absolute) return; // relative readings have no north
    this.pose = poseFrom(alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0);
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
    this.heading = this.pose = this.offset = null;
    window.removeEventListener('deviceorientationabsolute', this.listener);
    window.removeEventListener('deviceorientation', this.listener);
  }
}
