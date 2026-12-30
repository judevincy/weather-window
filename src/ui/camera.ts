/**
 * Camera view: the live back camera with the sun, moon, stars and forecast weather
 * drawn over it. The video never leaves the page: it is neither recorded nor sent.
 */
import { DEG, RAD, clamp, direction, localSiderealDeg, moonPosition, sunPosition, toHorizontal } from '../astro';
import { STARS } from '../astro/stars';
import type { Scene } from '../render/lighting';
import type { Location } from '../weather/types';
import type { Pose, Vec3 } from './compass';
import { byId, compassPoint, formatter } from './format';

const DEFAULT_FOV = 66; // degrees along the long side of a typical phone's main camera
const MINUTE = 60_000;
const SUN = '#ffd166';
const MOON = '#dfe7ff';

export interface CameraFrame {
  scene: Scene;
  time: number;
  live: boolean;
  location: Location;
  timezone: string;
  windFrom: number;
  windSpeed: number;
  pose: Pose | null;
  dt: number;
}

interface SunPath { key: string; points: { dir: Vec3; alt: number; hour: string }[]; events: { dir: Vec3; label: string }[] }

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const wrap180 = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180;
const random = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export class CameraView {
  active = false;
  private video = byId<HTMLVideoElement>('camera');
  private canvas = byId<HTMLCanvasElement>('ar');
  private reset = byId<HTMLButtonElement>('align-reset');
  private ctx = this.canvas.getContext('2d')!;
  private stream: MediaStream | null = null;
  private attempt = 0;
  private pose: Pose | null = null;
  // The user's corrections for compass error and lens width.
  private yaw = 0;
  private pitch = 0;
  private path: SunPath = { key: '', points: [], events: [] };
  private clock = 0;
  /** Set while waiting for the user to tap the real sun or moon. */
  private targets: Vec3[] | null = null;

  constructor(private fov: number | null, private onFov: (fov: number | null) => void, private onEnded: () => void, private onAligned: (result: 'moved' | 'lined-up' | 'too-far' | 'reset') => void) {
    this.initGestures();
    this.reset.addEventListener('click', () => {
      this.yaw = this.pitch = 0;
      this.fov = null;
      this.onFov(null);
      this.reset.hidden = true;
      this.onAligned('reset');
    });
  }

  /** Resolves false if it was closed again while the browser was still asking. */
  async open(): Promise<boolean> {
    const mine = ++this.attempt;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
    if (mine !== this.attempt) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    this.stream = stream;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => this.stream === stream && this.onEnded());
    this.video.srcObject = stream;
    this.video.hidden = this.canvas.hidden = false;
    this.pose = null;
    this.targets = null;
    this.reset.hidden = !this.yaw && !this.pitch;
    this.active = true;
    await this.video.play().catch(() => undefined); // autoplays anyway: muted and inline
    return true;
  }

  close(): void {
    this.attempt++;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.video.hidden = this.canvas.hidden = true;
    this.active = false;
  }

  /** Waits for a tap on the real sun or moon. False if neither is up. */
  awaitTap(loc: Location): boolean {
    const now = Date.now();
    const sun = sunPosition(now, loc.lat, loc.lon);
    const moon = moonPosition(now, loc.lat, loc.lon, sun);
    this.targets = [];
    if (sun.alt > 0) this.targets.push(direction(sun));
    if (moon.alt > 0 && moon.illumination > 0.04) this.targets.push(direction(moon)); // a thinner moon cannot be seen
    if (!this.targets.length) this.targets = null;
    return this.targets !== null;
  }

  cancelTap(): void {
    this.targets = null;
  }

  /** Works out the corrections that put the nearest target under the tapped point. */
  private lineUp(x: number, y: number): void {
    const targets = this.targets;
    this.targets = null;
    if (!targets || !this.pose) return;
    const f = this.focal();
    const [a, b, c] = unit([(x - this.canvas.clientWidth / 2) / f, (this.canvas.clientHeight / 2 - y) / f, 1]);
    const { right, up, forward } = this.pose;
    const tapped = (yaw: number, pitch: number): Vec3 => {
      const cam = this.correct(this.pose!, yaw, pitch);
      return cam.right.map((v, i) => v * a + cam.up[i]! * b + cam.forward[i]! * c) as Vec3;
    };
    const seen = tapped(this.yaw, this.pitch);
    const target = targets.reduce((best, t) => (dot(t, seen) > dot(best, seen) ? t : best));
    // Pitch sets the height of the tapped ray: A cos p + B sin p = K. Then yaw sets its bearing.
    const A = b * up[1] + c * forward[1];
    const B = c * up[1] - b * forward[1];
    const K = (target[1] - a * right[1]) / Math.hypot(A, B);
    const middle = Math.atan2(B, A);
    const pitches = Math.abs(K) > 1 ? [] : [middle + Math.acos(K), middle - Math.acos(K)].map((p) => wrap180(p * DEG));
    const pitch = pitches.sort((p, q) => Math.abs(p) - Math.abs(q))[0];
    // Gravity makes height reliable, so a big error there means something else was tapped.
    if (pitch === undefined || Math.abs(pitch) > 8) return this.onAligned('too-far');
    const from = tapped(0, pitch);
    this.pitch = pitch;
    this.yaw = wrap180((Math.atan2(target[0], target[2]) - Math.atan2(from[0], from[2])) * DEG);
    this.reset.hidden = false;
    this.onAligned('lined-up');
  }

  /** Focal length in CSS pixels, allowing for the crop that `object-fit: cover` makes. */
  private focal(): number {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const vw = this.video.videoWidth || w;
    const vh = this.video.videoHeight || h;
    const long = Math.max(vw, vh) * Math.max(w / vw, h / vh);
    return long / 2 / Math.tan(((this.fov ?? DEFAULT_FOV) * RAD) / 2);
  }

  /** One finger drags the drawing onto the real sky; two fingers resize it; a tap can line it up. */
  private initGestures(): void {
    const c = this.canvas;
    const touches = new Map<number, [number, number]>();
    const spread = (): number => {
      const [a, b] = [...touches.values()];
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    let start: [number, number] = [0, 0];
    let dragging = false;
    c.addEventListener('pointerdown', (e) => {
      start = [e.clientX, e.clientY];
      dragging = false;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      const from = touches.get(e.pointerId);
      if (!from) return;
      const before = spread();
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 1) {
        if (this.targets) return; // waiting for a tap, so ignore a wobbling finger
        if (!dragging && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) return;
        dragging = true;
        const f = this.focal();
        // Bearings crowd together higher up, so turn further there to keep up with the finger.
        const level = Math.max(0.2, Math.hypot(this.pose?.forward[0] ?? 1, this.pose?.forward[2] ?? 0));
        this.yaw -= ((e.clientX - from[0]) / f / level) * DEG;
        this.pitch = clamp(this.pitch + ((e.clientY - from[1]) / f) * DEG, -30, 30);
        this.onAligned('moved');
      } else if (touches.size === 2 && before > 0) {
        const half = Math.tan(((this.fov ?? DEFAULT_FOV) * RAD) / 2) * (before / Math.max(1, spread()));
        this.fov = clamp(2 * Math.atan(half) * DEG, 35, 110);
      }
      this.reset.hidden = false;
    });
    const release = (e: PointerEvent): void => {
      if (touches.size === 2) this.onFov(this.fov);
      else if (this.targets && e.type === 'pointerup' && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 16) this.lineUp(e.clientX, e.clientY);
      touches.delete(e.pointerId);
    };
    c.addEventListener('pointerup', release);
    c.addEventListener('pointercancel', release);
  }

  /** Eases towards the sensor pose to hide jitter, then applies the user's corrections. */
  private aim(target: Pose, dt: number): Pose {
    const k = 1 - Math.exp(-dt * 12);
    const mix = (a: Vec3, b: Vec3): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const old = this.pose;
    if (!old || dot(old.forward, target.forward) < 0 || dot(old.up, target.up) < 0) this.pose = target;
    else {
      const forward = unit(mix(old.forward, target.forward));
      const right = unit(cross(mix(old.up, target.up), forward));
      this.pose = { forward, right, up: cross(forward, right) };
    }
    return this.correct(this.pose!, this.yaw, this.pitch);
  }

  private correct(pose: Pose, yaw: number, pitch: number): Pose {
    const turn = (v: Vec3): Vec3 => {
      const c = Math.cos(yaw * RAD);
      const s = Math.sin(yaw * RAD);
      return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s];
    };
    const right = turn(pose.right);
    const up = turn(pose.up);
    const forward = turn(pose.forward);
    const c = Math.cos(pitch * RAD);
    const s = Math.sin(pitch * RAD);
    const tilt = (a: Vec3, b: Vec3, ka: number, kb: number): Vec3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
    return { right, up: tilt(up, forward, c, -s), forward: tilt(forward, up, c, s) };
  }

  private sunPath(time: number, loc: Location, timezone: string): SunPath {
    const parts = formatter(timezone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(time);
    const part = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const start = Math.floor(time / MINUTE) * MINUTE - (part('hour') * 60 + part('minute')) * MINUTE;
    const key = `${start},${loc.lat},${loc.lon},${timezone}`;
    if (key === this.path.key) return this.path;

    const clock = formatter(timezone, { hour: '2-digit', minute: '2-digit' });
    const points: SunPath['points'] = [];
    const events: SunPath['events'] = [];
    const RISE = -0.833; // refraction plus the sun's radius
    for (let m = 0; m <= 1440; m += 10) {
      const t = start + m * MINUTE;
      const sun = sunPosition(t, loc.lat, loc.lon);
      const last = points[points.length - 1];
      if (last && last.alt < RISE !== sun.alt < RISE) {
        const at = t - 10 * MINUTE * ((sun.alt - RISE) / (sun.alt - last.alt));
        events.push({ dir: direction(sunPosition(at, loc.lat, loc.lon)), label: `${sun.alt > last.alt ? 'Sunrise' : 'Sunset'} ${clock.format(at)}` });
      }
      points.push({ dir: direction(sun), alt: sun.alt, hour: m % 60 === 0 && m < 1440 ? clock.format(t) : '' });
    }
    return (this.path = { key, points, events });
  }

  render(frame: CameraFrame): void {
    const { canvas, ctx } = this;
    const { scene } = frame;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.clock += frame.dt;
    if (!frame.pose) return;

    const cam = this.aim(frame.pose, frame.dt);
    const f = this.focal();
    const project = (d: Vec3): [number, number] | null => {
      const z = dot(d, cam.forward);
      if (z < 0.05) return null;
      return [w / 2 + (dot(d, cam.right) / z) * f, h / 2 - (dot(d, cam.up) / z) * f];
    };
    const inside = (p: [number, number] | null, margin = 0): p is [number, number] =>
      !!p && p[0] > -margin && p[0] < w + margin && p[1] > -margin && p[1] < h + margin;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = (s: string, x: number, y: number, colour = '#fff', size = 12): void => {
      ctx.font = `600 ${size}px system-ui, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8, 12, 26, 0.65)';
      ctx.strokeText(s, x, y);
      ctx.fillStyle = colour;
      ctx.fillText(s, x, y);
    };

    // Looking ahead to a night hour in daylight: dim the video so the stars show.
    const night = clamp(-scene.sun.alt / 10, 0, 1);
    if (!frame.live && night > 0) {
      ctx.fillStyle = `rgba(4, 7, 18, ${0.6 * night})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Weather first, so markers stay readable on top of it.
    const roll = Math.atan2(cam.right[1], cam.up[1]);
    this.weather(scene, w, h, roll, frame, cam);

    // Horizon with compass points.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    this.line(Array.from({ length: 121 }, (_, i) => project(direction({ az: i * 3, alt: 0 }))), w);
    for (let az = 0; az < 360; az += 45) {
      const p = project(direction({ az, alt: 0 }));
      if (inside(p, 20)) text(compassPoint(az), p[0], p[1] + 14, az % 90 ? 'rgba(255,255,255,0.75)' : '#fff', az % 90 ? 11 : 15);
    }
    if (frame.windSpeed >= 1) {
      const p = project(direction({ az: frame.windFrom, alt: 0 }));
      if (inside(p, 60)) text(`Wind from here, ${Math.round(frame.windSpeed)} km/h`, p[0], p[1] + 34, '#a8e6ff');
    }

    // Stars, from the real catalogue. Hidden behind cloud only by fading, as the user is looking for them.
    if (scene.starVis > 0.02) {
      const lst = localSiderealDeg(frame.time, frame.location.lon);
      for (const star of STARS) {
        const at = toHorizontal(star, frame.location.lat, lst);
        if (at.alt < 0) continue;
        const p = project(direction(at));
        if (!inside(p)) continue;
        ctx.globalAlpha = scene.starVis * (1 - 0.6 * scene.overcast);
        ctx.fillStyle = '#eaf1ff';
        ctx.beginPath();
        ctx.arc(p[0], p[1], Math.max(0.8, 3.4 - star.mag * 0.7), 0, 7);
        ctx.fill();
        if (star.name) text(star.name, p[0], p[1] - 12, '#cddcff', 11);
        ctx.globalAlpha = 1;
      }
    }

    // Today's sun path with hour marks.
    const path = this.sunPath(frame.time, frame.location, frame.timezone);
    ctx.strokeStyle = SUN;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.8;
    this.line(path.points.map((p) => (p.alt > -1 ? project(p.dir) : null)), w);
    ctx.globalAlpha = 1;
    for (const { dir, alt, hour } of path.points) {
      const p = hour && alt > 0 ? project(dir) : null;
      if (!inside(p, 20)) continue;
      ctx.fillStyle = SUN;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3, 0, 7);
      ctx.fill();
      text(hour, p[0], p[1] - 14, SUN, 11);
    }
    for (const { dir, label } of path.events) {
      const p = project(dir);
      if (inside(p, 40)) text(label, p[0], p[1] - 18, SUN, 13);
    }

    const radius = Math.max(13, f * Math.tan(0.27 * RAD) * 2);
    if (!frame.live) {
      // Where the sun really is, for comparison while the timeline is moved.
      const now = sunPosition(Date.now(), frame.location.lat, frame.location.lon);
      const p = now.alt > -1 ? project(direction(now)) : null;
      if (inside(p, radius)) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(p[0], p[1], radius, 0, 7);
        ctx.stroke();
        ctx.setLineDash([]);
        text('Now', p[0], p[1] + radius + 14, '#fff', 13);
      }
    }
    if (scene.sun.alt > -1) {
      const p = project(scene.sunDir);
      if (inside(p, radius)) {
        const glow = ctx.createRadialGradient(p[0], p[1], radius * 0.4, p[0], p[1], radius * 3.5);
        glow.addColorStop(0, 'rgba(255, 214, 110, 0.75)');
        glow.addColorStop(1, 'rgba(255, 214, 110, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p[0] - radius * 4, p[1] - radius * 4, radius * 8, radius * 8);
        ctx.strokeStyle = '#fff3cf';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p[0], p[1], radius, 0, 7);
        ctx.stroke();
        text('Sun', p[0], p[1] + radius + 14, SUN, 13);
      } else this.pointer('Sun', scene.sunDir, cam, w, h, SUN, text);
    }
    if (scene.moon.alt > -1) {
      const p = project(scene.moonDir);
      if (inside(p, radius)) {
        this.moon(p, radius, scene, cam);
        text(`Moon ${Math.round(scene.moon.illumination * 100)}%`, p[0], p[1] + radius + 14, MOON, 13);
      } else this.pointer('Moon', scene.moonDir, cam, w, h, MOON, text);
    }
  }

  /** Strokes a polyline, breaking it where points are behind the camera or wrap round. */
  private line(points: ([number, number] | null)[], w: number): void {
    const { ctx } = this;
    ctx.beginPath();
    let last: [number, number] | null = null;
    for (const p of points) {
      if (p && last && Math.hypot(p[0] - last[0], p[1] - last[1]) < w * 4) ctx.lineTo(p[0], p[1]);
      else if (p) ctx.moveTo(p[0], p[1]);
      last = p;
    }
    ctx.stroke();
  }

  /** Arrow near the edge of the screen showing which way to turn. */
  private pointer(name: string, dir: Vec3, cam: Pose, w: number, h: number, colour: string, text: (s: string, x: number, y: number, c?: string, size?: number) => void): void {
    const angle = Math.atan2(-dot(dir, cam.up), dot(dir, cam.right));
    const x = w / 2 + Math.cos(angle) * (w / 2 - 44);
    const y = h * 0.45 + Math.sin(angle) * h * 0.24;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // A long shaft: a bare triangle does not show which corner is the tip.
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(8, -9);
    ctx.lineTo(18, 0);
    ctx.lineTo(8, 9);
    ctx.strokeStyle = 'rgba(8, 12, 26, 0.65)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
    text(name, x - Math.cos(angle) * 8, y + 16 + Math.abs(Math.sin(angle)) * 16, colour);
  }

  private moon(p: [number, number], r: number, scene: Scene, cam: Pose): void {
    const { ctx } = this;
    // The lit limb faces the sun along the great circle between them.
    const k = dot(scene.sunDir, scene.moonDir);
    const t = scene.sunDir.map((v, i) => v - k * scene.moonDir[i]!) as Vec3;
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(-dot(t, cam.up), dot(t, cam.right)));
    ctx.fillStyle = 'rgba(40, 48, 72, 0.8)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    const c = 1 - 2 * scene.moon.illumination; // terminator: +1 new, -1 full
    ctx.fillStyle = MOON;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(0, 0, Math.abs(c) * r, r, 0, Math.PI / 2, -Math.PI / 2, c > 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.stroke();
    ctx.restore();
  }

  private weather(scene: Scene, w: number, h: number, roll: number, frame: CameraFrame, cam: Pose): void {
    const { ctx } = this;
    if (scene.haze > 0.3) {
      ctx.fillStyle = `rgba(196, 202, 210, ${0.75 * clamp((scene.haze - 0.3) / 0.7, 0, 1)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (scene.rain <= 0 && scene.snow <= 0) return;
    const size = Math.hypot(w, h);
    const to = direction({ az: frame.windFrom + 180, alt: 0 });
    const slant = clamp((dot(to, cam.right) * frame.windSpeed) / 55, -0.7, 0.7);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(roll); // drops fall towards the ground however the phone is held
    ctx.transform(1, 0, slant, 1, 0, 0);
    const fall = (i: number, speed: number): [number, number] => [
      (random(i) - 0.5) * size * 1.7,
      (((random(i + 0.5) + this.clock * speed) % 1) - 0.5) * size * 1.1,
    ];
    if (scene.rain > 0) {
      for (const [layer, length, width, alpha] of [[0, 16, 1, 0.35], [1, 28, 1.6, 0.5]] as const) {
        ctx.strokeStyle = `rgba(214, 226, 244, ${alpha})`;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < 40 + 170 * scene.rain; i++) {
          const [x, y] = fall(i + layer * 1000, 0.9 + 0.5 * layer + 0.3 * random(i + 0.2));
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + length);
        }
        ctx.stroke();
      }
    }
    if (scene.snow > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      for (let i = 0; i < 60 + 200 * scene.snow; i++) {
        const [x, y] = fall(i, 0.08 + 0.1 * random(i + 0.2));
        const sway = Math.sin(this.clock * 1.3 + i) * 9;
        const r = 1.2 + 2.6 * random(i + 0.7);
        ctx.moveTo(x + sway + r, y);
        ctx.arc(x + sway, y, r, 0, 7);
      }
      ctx.fill();
    }
    ctx.restore();
  }
}
