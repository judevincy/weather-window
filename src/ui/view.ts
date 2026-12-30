/** The View menu: scenery, window frame and automatic movement. */
import { FRAMES, saveSettings, type Frame, type Settings } from '../config';
import type { Renderer } from '../render/renderer';
import { SCENERY, sceneryById } from '../scenery';
import { byId } from './format';
import type { Panorama } from './panorama';

const CYCLE_MS = 3 * 60_000;

export function initView(settings: Settings, renderer: Renderer, panorama: Panorama): void {
  const toggle = byId<HTMLButtonElement>('view-toggle');
  const menu = byId<HTMLFormElement>('view');
  const scenery = byId<HTMLSelectElement>('scenery');
  const frame = byId<HTMLSelectElement>('frame');
  const autoPan = byId<HTMLInputElement>('autopan');
  const cycle = byId<HTMLInputElement>('cycle');
  const pane = byId('window');
  let timer = 0;

  const open = (on: boolean): void => {
    menu.hidden = !on;
    // The top bar wraps on narrow screens, so hang the menu below wherever the button is.
    menu.style.top = `${toggle.getBoundingClientRect().bottom + 10}px`;
    toggle.setAttribute('aria-expanded', String(on));
  };
  toggle.addEventListener('click', () => open(menu.hidden === true));
  menu.addEventListener('submit', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => e.key === 'Escape' && open(false));
  byId('sky').addEventListener('pointerdown', () => open(false));

  const showScenery = (id: string): void => {
    const s = sceneryById(id);
    scenery.value = s.id;
    renderer.setScenery(s.photo ? { url: `./scenery/${s.photo.file}`, top: s.photo.top, bottom: s.photo.bottom } : null);
  };
  const showFrame = (f: Frame): void => {
    frame.value = f;
    pane.className = `window ${f}`;
    renderer.glass = f !== 'none';
  };
  const schedule = (): void => {
    window.clearInterval(timer);
    if (!settings.cycle || SCENERY.length < 2) return;
    timer = window.setInterval(() => {
      const next = SCENERY[(SCENERY.findIndex((s) => s.id === settings.scenery) + 1) % SCENERY.length]!;
      settings.scenery = next.id;
      showScenery(next.id);
    }, CYCLE_MS);
  };

  scenery.append(...SCENERY.map((s) => new Option(s.name, s.id)));
  // A menu with a single choice is only clutter.
  byId('scenery-row').hidden = byId('cycle-row').hidden = SCENERY.length < 2;
  showScenery(settings.scenery);
  showFrame(settings.frame);
  autoPan.checked = panorama.autoPan = settings.autoPan;
  cycle.checked = settings.cycle;
  schedule();

  scenery.addEventListener('change', () => {
    settings.scenery = scenery.value;
    saveSettings({ scenery: scenery.value });
    showScenery(scenery.value);
    schedule();
  });
  frame.addEventListener('change', () => {
    const f = FRAMES.find((x) => x === frame.value) ?? 'none';
    saveSettings({ frame: f });
    showFrame(f);
  });
  autoPan.addEventListener('change', () => {
    panorama.autoPan = autoPan.checked;
    saveSettings({ autoPan: autoPan.checked });
  });
  cycle.addEventListener('change', () => {
    settings.cycle = cycle.checked;
    saveSettings({ cycle: cycle.checked });
    schedule();
  });
}
