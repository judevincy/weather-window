/**
 * Phone and tablet compass: the view follows the direction the back of the device
 * faces. Browsers only deliver orientation events on secure (https) pages.
 */

const RAD = Math.PI / 180;

interface OrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number; // iOS
}

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied' | 'prompt'> };

/**
 * Compass bearing in degrees from W3C orientation angles. Adds the horizontal parts of
 * "out of the back" (dominant when held upright) and "top of the screen" (dominant
 * when held flat), so it stays steady at any tilt. Null if neither is meaningful.
 */
export function headingFrom(alpha: number, beta: number, gamma: number, screenAngle: number): number | null {
  const [ca, sa] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)];
  const [cb, sb] = [Math.cos(beta * RAD), Math.sin(beta * RAD)];
  const [cg, sg] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  const [cs, ss] = [Math.cos(screenAngle * RAD), Math.sin(screenAngle * RAD)];
  // Device axes in world (east, north).
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg] as const;
  const y = [-sa * cb, ca * cb] as const;
  const back = [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg)] as const;
  const east = back[0] + x[0] * ss + y[0] * cs;
  const north = back[1] + x[1] * ss + y[1] * cs;
  if (Math.hypot(east, north) < 0.2) return null;
  return (Math.atan2(east, north) / RAD + 360) % 360;
}

/** True for touch-first devices that expose orientation events. */
export const hasCompass = (): boolean => 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;

export class Compass {
  active = false;
  /** Latest bearing, or null until the sensor reports. */
  heading: number | null = null;

  private listener = (event: Event): void => {
    const e = event as OrientationEvent;
    let alpha: number | null = null;
    if (typeof e.webkitCompassHeading === 'number') alpha = 360 - e.webkitCompassHeading;
    else if (e.absolute) alpha = e.alpha; // relative readings have no north
    if (alpha === null || e.beta === null || e.gamma === null) return;
    const h = headingFrom(alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0);
    if (h !== null) this.heading = h;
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
    this.heading = null;
    window.removeEventListener('deviceorientationabsolute', this.listener);
    window.removeEventListener('deviceorientation', this.listener);
  }
}
