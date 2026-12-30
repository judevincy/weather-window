/** Drag, swipe and arrow-key panning with inertia, plus the compass ticks. */
import { byId, compassPoint } from './format';

const KEY_SPEED = 45; // degrees per second
const PAN_SPEED = 1.5;
const PAN_PAUSE = 15_000; // ms of quiet after manual panning

export class Panorama {
  /** Unwrapped azimuth of the view centre, degrees. */
  yaw = 180;
  private velocity = 0;
  private dragging = false;
  private keys = new Set<string>();
  private ticks: { az: number; el: HTMLSpanElement }[] = [];
  private heading = byId('heading');
  /** Set while the device compass steers the view. */
  target: number | null = null;
  autoPan = false;
  private manualAt = -PAN_PAUSE;
  /** Called when the user pans by hand. */
  onManual: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, private hfov: () => number) {
    const compass = byId('compass');
    for (let az = 0; az < 360; az += 15) {
      const el = document.createElement('span');
      if (az % 45 === 0) el.textContent = compassPoint(az);
      if (az % 90 !== 0) el.className = 'minor';
      compass.append(el);
      this.ticks.push({ az, el });
    }

    let lastX = 0;
    let lastTime = 0;
    let dragged = 0;
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.velocity = 0;
      dragged = 0;
      lastX = e.clientX;
      lastTime = e.timeStamp;
      canvas.setPointerCapture(e.pointerId);
      canvas.focus({ preventScroll: true });
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const delta = -((e.clientX - lastX) / canvas.clientWidth) * this.hfov();
      const dt = Math.max(8, e.timeStamp - lastTime) / 1000;
      // A tap or a shaky finger must not switch the compass off.
      dragged += Math.abs(e.clientX - lastX);
      this.manualAt = performance.now();
      if (dragged > 12) this.onManual();
      this.yaw += delta;
      this.velocity = delta / dt;
      lastX = e.clientX;
      lastTime = e.timeStamp;
    });
    const release = (e: PointerEvent): void => {
      this.dragging = false;
      if (e.timeStamp - lastTime > 80) this.velocity = 0;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.onManual();
        this.manualAt = performance.now();
        this.keys.add(e.key);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key));
    window.addEventListener('blur', () => this.keys.clear());
  }

  update(dt: number): void {
    const key = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    if (key) this.velocity = key * KEY_SPEED;
    if (this.target !== null) {
      // Shortest way round, smoothed to hide sensor jitter.
      const turn = ((((this.target - this.yaw) % 360) + 540) % 360) - 180;
      this.yaw += turn * (1 - Math.exp(-dt * 8));
      this.velocity = 0;
    } else if (!this.dragging) {
      this.yaw += this.velocity * dt;
      this.velocity *= Math.exp(-dt * 4);
      if (this.autoPan && performance.now() - this.manualAt > PAN_PAUSE) this.yaw += PAN_SPEED * dt;
    }
    const centre = ((this.yaw % 360) + 360) % 360;
    const heading = `${compassPoint(centre)} ${Math.round(centre) % 360}°`;
    if (this.heading.textContent !== heading) this.heading.textContent = heading;
    const hfov = this.hfov();
    for (const { az, el } of this.ticks) {
      const d = ((((az - centre) % 360) + 540) % 360) - 180;
      const visible = Math.abs(d) < hfov / 2;
      el.hidden = !visible;
      if (visible) el.style.left = `${(0.5 + d / hfov) * 100}%`;
    }
  }
}
