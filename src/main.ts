import './ui/styles.css';
import { AudioEngine } from './audio/audioEngine';
import { NOWHERE, clearQueryLocation, homeLocation, loadSettings, samePlace, saveSettings } from './config';
import { deriveScene, smoothstep, type Scene } from './render/lighting';
import { Renderer } from './render/renderer';
import { CameraView } from './ui/camera';
import { Compass, hasCompass } from './ui/compass';
import { PlaceSync } from './sync';
import { byId } from './ui/format';
import { Panorama } from './ui/panorama';
import { initScrubber } from './ui/scrubber';
import { initSearch } from './ui/search';
import { initTelemetry } from './ui/telemetry';
import { initView } from './ui/view';
import { CACHE_TTL, loadForecast } from './weather/cache';
import { demoForecast } from './weather/demo';
import { conditionsAt, lerpAngle, liveConditions } from './weather/interpolate';
import { FIELDS, type Conditions, type Forecast, type Location, type Source } from './weather/types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const RETRY_OFFLINE = 60_000;

const settings = loadSettings();
const canvas = byId<HTMLCanvasElement>('sky');
const audio = new AudioEngine(settings.volume);

let forecast: Forecast | null = null;
let source: Source = 'live';
let generation = 0;
let nextLoad = 0;
let live = true;
let manualTime = Date.now();
let playing = false;
let playSpeed = 1;

// What is on screen, eased towards the target so nothing snaps.
let shown: Conditions | null = null;
let timeOffset = 0;
let previousTime = Date.now();

// --- status ------------------------------------------------------------------

const status = byId('status');
function setStatus(message: string): void {
  status.textContent = message;
  status.hidden = !message;
}

/** Shows a message for a few seconds, unless something newer replaces it. */
function notify(message: string): void {
  setStatus(message);
  window.setTimeout(() => status.textContent === message && setStatus(''), 6000);
}

let renderer: Renderer;
try {
  renderer = new Renderer(canvas, settings.quality, setStatus);
} catch (err) {
  setStatus(`Cannot start the sky: ${(err as Error).message}`);
  throw err;
}
const panorama = new Panorama(canvas, () => renderer.view().hfov);
const telemetry = initTelemetry();

// --- data --------------------------------------------------------------------

async function load(): Promise<void> {
  const mine = ++generation;
  if (settings.location === NOWHERE) {
    forecast = demoForecast(NOWHERE);
    nextLoad = Infinity;
    scrubber.setForecast(forecast);
    return setStatus('Search for your city to begin. This is a demo sky.');
  }
  const result = await loadForecast(settings.location);
  if (mine !== generation) return; // a newer location won the race
  forecast = result.forecast;
  source = result.source;
  const { busyUntil } = result;
  // Age cached data from when it was fetched, so it still refreshes on time.
  nextLoad = busyUntil ?? (source === 'live' || source === 'cache' ? forecast.fetchedAt + CACHE_TTL : Date.now() + RETRY_OFFLINE);
  scrubber.setForecast(forecast);
  setStatus(
    busyUntil && source === 'demo' ? 'The weather service has had too many requests from your network. Showing a demo sky and trying again later.'
    : busyUntil ? 'The weather service is busy. Showing the last saved forecast.'
    : source === 'demo' ? 'Offline: showing a demo sky. Retrying automatically.'
    : source === 'stale' ? 'Offline: showing the last saved forecast.'
    : '',
  );
}

function selectLocation(loc: Location): void {
  settings.location = loc;
  saveSettings({ location: loc });
  clearQueryLocation();
  listPlaces();
  setStatus(`Loading ${loc.name}…`);
  void load();
}

function refreshIfDue(): void {
  if (forecast && Date.now() > nextLoad) {
    nextLoad = Date.now() + RETRY_OFFLINE;
    void load();
  }
}

// --- controls ----------------------------------------------------------------

const scrubber = initScrubber({
  onScrub(time) {
    live = false;
    playing = false;
    manualTime = time;
    timeOffset = 0;
    previousTime = time;
  },
  onNow() {
    live = true;
    playing = false;
  },
  onPlayToggle() {
    playing = !playing;
    if (playing && live) {
      manualTime = Date.now();
      live = false;
    }
  },
  onSpeed: (s) => (playSpeed = s),
});

initSearch(selectLocation);

const placeList = byId<HTMLSelectElement>('places');
const savePlace = byId<HTMLButtonElement>('save-place');
const home = homeLocation();

/** Lists home, the saved places and, if it is neither, the place on show. */
function listPlaces(): void {
  const here = settings.location;
  const kept = home ? [home, ...settings.places.filter((p) => !samePlace(p, home))] : settings.places;
  const known = kept.findIndex((p) => samePlace(p, here));
  placeList.replaceChildren(...kept.map((p, i) => new Option(p.name, String(i))));
  if (known < 0) placeList.prepend(new Option(here.name, ''));
  placeList.value = known < 0 ? '' : String(known);
  placeList.onchange = () => {
    const p = kept[Number(placeList.value)];
    if (placeList.value && p) selectLocation(p);
    placeList.blur();
  };
  const saved = known >= 0;
  savePlace.hidden = here === NOWHERE || (!!home && samePlace(home, here));
  savePlace.textContent = saved ? 'Remove' : 'Save';
  savePlace.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${here.name}`);
}
const placeSync = new PlaceSync({ places: settings.places, user: settings.placesUser }, (places, placesUser) => {
  settings.places = places;
  saveSettings({ places, placesUser });
  listPlaces();
});
savePlace.addEventListener('click', () => {
  const here = settings.location;
  const others = settings.places.filter((p) => !samePlace(p, here));
  const removing = others.length < settings.places.length;
  settings.places = removing ? others : [...others, here];
  saveSettings({ places: settings.places });
  placeSync.push(settings.places);
  listPlaces();
  notify(removing ? `${here.name} removed from your places.` : `${here.name} saved to your places.`);
});
listPlaces();
void placeSync.start();

const soundButton = byId<HTMLButtonElement>('sound');
const volume = byId<HTMLInputElement>('volume');
volume.value = String(settings.volume);
if (settings.sound) soundButton.textContent = 'Resume sound';
soundButton.addEventListener('click', async () => {
  const on = !audio.enabled;
  soundButton.setAttribute('aria-pressed', String(on));
  soundButton.textContent = on ? 'Sound on' : 'Sound off';
  saveSettings({ sound: on });
  if (on) {
    try {
      await audio.enable();
    } catch (err) {
      console.warn('Audio unavailable:', err);
      soundButton.textContent = 'No audio';
    }
  } else audio.disable();
});
volume.addEventListener('input', () => {
  audio.setVolume(Number(volume.value));
  saveSettings({ volume: Number(volume.value) });
});

const unitButton = byId<HTMLButtonElement>('unit');
unitButton.textContent = `°${settings.unit}`;
unitButton.addEventListener('click', () => {
  settings.unit = settings.unit === 'C' ? 'F' : 'C';
  unitButton.textContent = `°${settings.unit}`;
  saveSettings({ unit: settings.unit });
});

const qualityButton = byId<HTMLButtonElement>('quality');
const qualityLabel = (): string => (settings.quality === 'high' ? 'HQ' : 'LQ');
qualityButton.textContent = qualityLabel();
qualityButton.addEventListener('click', () => {
  settings.quality = settings.quality === 'high' ? 'low' : 'high';
  renderer.setQuality(settings.quality);
  qualityButton.textContent = qualityLabel();
  saveSettings({ quality: settings.quality });
});

const ui = byId('ui');
const reveal = byId<HTMLButtonElement>('reveal');
function setZen(on: boolean): void {
  ui.hidden = on;
  reveal.hidden = !on;
  if (on) (document.activeElement as HTMLElement | null)?.blur();
}
byId('zen').addEventListener('click', () => setZen(true));
reveal.addEventListener('click', () => setZen(false));
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'h' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.target instanceof HTMLInputElement && e.target.type === 'search') return;
  setZen(!ui.hidden);
});

initView(settings, renderer, panorama);

// --- device compass ----------------------------------------------------------

const compass = new Compass();
const compassButton = byId<HTMLButtonElement>('compass-toggle');

function stopCompass(): void {
  compass.stop();
  panorama.target = null;
  compassButton.setAttribute('aria-pressed', 'false');
}

function retryOnTap(): void {
  let x = 0;
  canvas.addEventListener('pointerdown', (e) => (x = e.clientX));
  const tap = (e: PointerEvent): void => {
    if (Math.abs(e.clientX - x) > 12) return; // that was a drag
    canvas.removeEventListener('pointerup', tap);
    if (!compass.active && settings.compass) void startCompass(true);
  };
  canvas.addEventListener('pointerup', tap);
}

async function startCompass(tapped: boolean): Promise<void> {
  const explain = (message: string): void => {
    stopCompass();
    if (!tapped) return; // stay quiet when it was only an automatic attempt
    notify(message);
  };
  if (!window.isSecureContext) return explain('The compass needs the https:// address of this page.');
  try {
    const result = await compass.start();
    // The first tap on the sky is enough for the browser to grant access.
    if (result === 'ask-on-tap' && !tapped) return retryOnTap();
    if (result !== 'on') return explain('Compass access was refused.');
  } catch {
    return explain('Tap Compass again and allow access.'); // iOS refuses without a tap
  }
  compassButton.setAttribute('aria-pressed', 'true');
  window.setTimeout(() => {
    // An automatic attempt keeps listening: a slow sensor may still report.
    if (tapped && compass.active && compass.heading === null) explain('No compass reading from this device.');
  }, 3000);
}

if (hasCompass()) {
  compassButton.hidden = false;
  compassButton.addEventListener('click', () => {
    const on = !compass.active;
    saveSettings({ compass: on });
    if (on) void startCompass(true);
    else stopCompass();
  });
  // Dragging takes over for this visit; the preference is unchanged.
  panorama.onManual = () => compass.active && stopCompass();
  if (settings.compass) void startCompass(false);
}

// --- camera view (phones and tablets) ----------------------------------------

const cameraButton = byId<HTMLButtonElement>('camera-toggle');
const camera = new CameraView(settings.cameraFov, (cameraFov) => saveSettings({ cameraFov }), () => closeCamera(), (result) => {
  if (result === 'moved') compass.hold = true; // the user knows better than the compass
  if (result === 'moved') return;
  compass.hold = result === 'lined-up' || (compass.hold && result === 'too-far');
  endLineUp();
  notify(
    result === 'lined-up' ? 'Lined up.'
    : result === 'reset' ? 'Back to the phone compass.'
    : 'That is too far from the height of the sun or moon. Tap Line up to try again.',
  );
});
const lineUpButton = byId<HTMLButtonElement>('line-up');
function endLineUp(): void {
  camera.cancelTap();
  lineUpButton.setAttribute('aria-pressed', 'false');
}
lineUpButton.addEventListener('click', () => {
  if (lineUpButton.getAttribute('aria-pressed') === 'true') {
    endLineUp();
    return setStatus('');
  }
  if (!camera.awaitTap(settings.location)) return notify('The sun and moon are both down. Drag the view to line it up instead.');
  lineUpButton.setAttribute('aria-pressed', 'true');
  setStatus('Tap the real sun or moon on the screen. Do not look straight at the sun.');
});
compass.onSwing = () => {
  if (camera.active && lineUpButton.getAttribute('aria-pressed') !== 'true') {
    notify('The compass is unsteady. Move your phone in a figure of 8, away from metal, or tap Line up.');
  }
};
let cameraWanted = false;
let compassBefore = false;

function closeCamera(): void {
  if (!cameraWanted) return;
  cameraWanted = false;
  camera.close();
  endLineUp();
  compass.hold = false;
  lineUpButton.hidden = true;
  document.body.classList.remove('camera');
  cameraButton.setAttribute('aria-pressed', 'false');
  cameraButton.textContent = 'Camera';
  byId('align-reset').hidden = true;
  if (!compassBefore) stopCompass();
}

async function openCamera(): Promise<void> {
  if (!window.isSecureContext || !navigator.mediaDevices) return notify('The camera needs the https:// address of this page.');
  cameraWanted = true;
  compassBefore = compass.active;
  cameraButton.setAttribute('aria-pressed', 'true');
  const fail = (message: string): void => {
    if (!cameraWanted) return;
    closeCamera();
    notify(message);
  };
  // Motion first: iOS only shows that prompt directly after the tap.
  const motion = await compass.start().catch(() => 'refused' as const);
  if (motion !== 'on') return fail('The camera view needs motion access to know where you point it.');
  try {
    if (!(await camera.open())) return;
  } catch (err) {
    const refused = (err as Error).name === 'NotAllowedError';
    return fail(refused ? 'Camera access was refused. Allow it in your browser or app settings.' : 'No camera available.');
  }
  document.body.classList.add('camera');
  live = true; // start with the sky as it is now
  playing = false;
  cameraButton.textContent = 'Close camera';
  lineUpButton.hidden = false;
  if (home && (home.lat !== settings.location.lat || home.lon !== settings.location.lon)) {
    notify(`This is the sky over ${settings.location.name}. Close the camera and pick ${home.name} for where you are.`);
  } else notify('Sun or moon in the wrong place? Tap Line up, or drag. Pinch to resize.');
  window.setTimeout(() => {
    if (camera.active && !compass.pose) fail('No compass reading from this device, so the sky cannot be lined up.');
  }, 4000);
}

if (hasCompass()) {
  cameraButton.hidden = false;
  cameraButton.addEventListener('click', () => (cameraWanted ? closeCamera() : void openCamera()));
}

// --- animation ---------------------------------------------------------------

function ease(from: Conditions, to: Conditions, k: number): Conditions {
  const out = { ...to };
  for (const f of FIELDS) out[f] = from[f] + (to[f] - from[f]) * k;
  out.wind_direction_10m = lerpAngle(from.wind_direction_10m, to.wind_direction_10m, k);
  out.weather_code = to.weather_code;
  out.is_day = to.is_day;
  out.thunder = from.thunder + (to.thunder - from.thunder) * k;
  return out;
}

const clouds = { low: [0.13, 0.4] as [number, number], mid: [0.57, 0.2] as [number, number], high: [0.3, 0] as [number, number] };
const wrap1 = (v: number): number => ((v % 1) + 1) % 1;
let flashStart = -10;
let flashAz = 0;
let flashStrength = 0;
let nextStrike = 0;

function lightning(now: number, thunder: number, yaw: number): number {
  if (thunder > 0.5 && now > nextStrike) {
    if (nextStrike > 0) {
      flashStart = now;
      flashAz = yaw + (Math.random() - 0.5) * 140;
      flashStrength = 0.45 + Math.random() * 0.55;
      audio.thunder(0.5 + Math.random() * 2, flashStrength);
    }
    nextStrike = now + 6 + Math.random() * 20;
  } else if (thunder <= 0.5) nextStrike = 0;
  const t = now - flashStart;
  if (t > 0.9) return 0;
  // A double pulse, like a real return stroke.
  return flashStrength * (Math.exp(-t * 14) + 0.7 * Math.exp(-Math.pow((t - 0.22) * 16, 2)));
}

let scene: Scene | null = null;
const pane = byId('window');
let last = performance.now();
let uiClock = 0;
let frameId = 0;

function frame(stamp: number): void {
  frameId = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (stamp - last) / 1000);
  last = stamp;
  if (compass.active) panorama.target = compass.heading;
  panorama.update(dt);
  if (!forecast) return;

  const now = Date.now();
  const first = forecast.times[0]!;
  const end = forecast.times[forecast.times.length - 1]!;
  if (playing) {
    manualTime += dt * playSpeed * HOUR;
    if (manualTime >= end) manualTime = first;
  }
  const time = live ? now : manualTime;
  const target = live ? liveConditions(forecast, now) : conditionsAt(forecast, time);

  // After a jump (Now, loop, new place) sweep at most half a day instead of snapping.
  if (Math.abs(time - previousTime) > 2 * HOUR) {
    const gap = previousTime + timeOffset - time;
    timeOffset = ((((gap + DAY / 2) % DAY) + DAY) % DAY) - DAY / 2;
  }
  previousTime = time;
  timeOffset *= Math.exp(-dt * 3);

  shown = shown ? ease(shown, target, 1 - Math.exp(-dt * 3.5)) : target;
  scene = deriveScene({ ...shown, time: time + timeOffset }, settings.location);

  // Drift accumulates, so a change of wind bends the motion without teleporting the clouds.
  const to = ((shown.wind_direction_10m + 180) * Math.PI) / 180;
  const windDir: [number, number] = [Math.sin(to), Math.cos(to)];
  const drift = dt * (2 + shown.wind_speed_10m) * (playing ? 1 + playSpeed : 1) * 0.00002;
  for (const [layer, rate] of [[clouds.low, 1], [clouds.mid, 1.5]] as const) {
    layer[0] = wrap1(layer[0] + windDir[0] * drift * rate);
    layer[1] = wrap1(layer[1] + windDir[1] * drift * rate);
  }
  clouds.high[0] = wrap1(clouds.high[0] + drift * 0.5);

  const seconds = stamp / 1000;
  const daylight = (0.3 + 0.7 * smoothstep(-9, 12, scene.sun.alt)).toFixed(2);
  if (pane.style.getPropertyValue('--daylight') !== daylight) pane.style.setProperty('--daylight', daylight);
  const flash = lightning(seconds, shown.thunder, panorama.yaw);
  if (camera.active) {
    camera.render({
      scene, time: time + timeOffset, live, location: settings.location, timezone: forecast.timezone,
      windFrom: shown.wind_direction_10m, windSpeed: shown.wind_speed_10m, pose: compass.pose, dt,
    });
  } else renderer.render({
    scene,
    yaw: panorama.yaw,
    time: seconds,
    cloudOffsets: clouds,
    windDir,
    windSpeed: shown.wind_speed_10m,
    flash,
    flashAz,
  });

  uiClock += dt;
  if (uiClock > 0.1) {
    uiClock = 0;
    telemetry.show(target, settings.location, settings.unit);
    scrubber.show(time, live, playing);
    const calm = 1 - smoothstep(8, 25, shown.wind_speed_10m);
    audio.update({
      windKmh: shown.wind_speed_10m,
      rain: scene.rain,
      night: (1 - smoothstep(-10, -2, scene.sun.alt)) * calm * (1 - scene.overcast) * (scene.rain > 0 ? 0 : 1),
    });
    refreshIfDue();
  }
}

document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frameId);
  if (document.hidden) closeCamera(); // never film in the background
  if (!document.hidden) {
    last = performance.now();
    refreshIfDue();
    frameId = requestAnimationFrame(frame);
  }
});
window.addEventListener('online', () => void load());

setStatus(`Loading ${settings.location.name}…`);
void load();
frameId = requestAnimationFrame(frame);
