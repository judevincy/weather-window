import { RAD } from '../astro';
import vertexSource from '../shaders/fullscreen.vert?raw';
import common from '../shaders/common.glsl?raw';
import skySource from '../shaders/sky.frag?raw';
import compositeSource from '../shaders/composite.frag?raw';
import type { Scene } from './lighting';

export type Quality = 'low' | 'high';

const QUALITY = {
  low: { maxDpr: 1, skyScale: 0.4, octaves: 4 },
  high: { maxDpr: 1.5, skyScale: 0.65, octaves: 5 },
} as const;

type GL = WebGLRenderingContext | WebGL2RenderingContext;
type Uniform = number | readonly number[] | Float32Array;

export interface FrameState {
  scene: Scene;
  /** Unwrapped view azimuth in degrees. */
  yaw: number;
  time: number;
  cloudOffsets: { low: [number, number]; mid: [number, number]; high: [number, number] };
  /** Unit vector the wind blows towards (east, north). */
  windDir: [number, number];
  windSpeed: number;
  flash: number;
  flashAz: number;
}

class Program {
  private locations = new Map<string, WebGLUniformLocation | null>();
  constructor(private gl: GL, readonly handle: WebGLProgram) {}

  set(values: Record<string, Uniform>): void {
    const gl = this.gl;
    for (const [name, v] of Object.entries(values)) {
      let loc = this.locations.get(name);
      if (loc === undefined) {
        loc = gl.getUniformLocation(this.handle, name);
        this.locations.set(name, loc);
      }
      if (loc === null) continue;
      if (typeof v === 'number') gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2f(loc, v[0]!, v[1]!);
      else if (v.length === 3) gl.uniform3f(loc, v[0]!, v[1]!, v[2]!);
      else gl.uniformMatrix3fv(loc, false, v as Float32Array);
    }
  }

  int(name: string, v: number): void {
    this.gl.uniform1i(this.gl.getUniformLocation(this.handle, name), v);
  }
}

export class Renderer {
  private gl!: GL;
  private isGl2 = false;
  private sky!: Program;
  private composite!: Program;
  private noise!: WebGLTexture;
  private skyTexture!: WebGLTexture;
  private framebuffer!: WebGLFramebuffer;
  private skySize = [0, 0];
  private quality: Quality;
  private lost = false;
  private sceneTexture!: WebGLTexture;
  private photo: { image: HTMLImageElement; top: number; bottom: number } | null = null;
  private wanted = '';
  /** Draw water drops on the window glass when it rains. */
  glass = false;

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality, onStatus: (message: string) => void) {
    this.quality = quality;
    const options: WebGLContextAttributes = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    const gl2 = canvas.getContext('webgl2', options);
    const gl = gl2 ?? canvas.getContext('webgl', options);
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.isGl2 = !!gl2;
    this.init();

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // required, or the context is never restored
      this.lost = true;
      onStatus('Graphics context lost. Waiting for the browser to restore it…');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.init();
      this.lost = false;
      this.upload();
      onStatus('');
    });
  }

  setQuality(q: Quality): void {
    if (q === this.quality) return;
    this.quality = q;
    this.gl.deleteProgram(this.sky.handle);
    this.sky = this.buildSky();
  }

  /** Switches the foreground: a photo cut-out, or null for the drawn hills. */
  setScenery(photo: { url: string; top: number; bottom: number } | null): void {
    this.wanted = photo?.url ?? '';
    if (!photo) {
      this.photo = null;
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (this.wanted !== photo.url) return; // a newer choice won
      this.photo = { image, top: photo.top, bottom: photo.bottom };
      this.upload();
    };
    image.onerror = () => console.warn('Scenery failed to load:', photo.url);
    image.src = photo.url;
  }

  private upload(): void {
    if (!this.photo || this.lost) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
    let source: HTMLImageElement | HTMLCanvasElement = this.photo.image;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (source.width > max) {
      // Older devices: shrink to the largest power-of-two width they accept.
      const small = document.createElement('canvas');
      small.width = 2 ** Math.floor(Math.log2(max));
      small.height = small.width / 4;
      small.getContext('2d')!.drawImage(source, 0, 0, small.width, small.height);
      source = small;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.activeTexture(gl.TEXTURE0);
  }

  private init(): void {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.noise = this.texture(gl.REPEAT);
    const data = new Uint8Array(256 * 256 * 4);
    let seed = 0x2f6e2b1; // fixed seed: the same hills and clouds every visit
    for (let i = 0; i < data.length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      data[i] = seed >>> 24;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);

    this.skyTexture = this.texture(gl.CLAMP_TO_EDGE);
    this.framebuffer = gl.createFramebuffer()!;
    this.skySize = [0, 0];
    this.sky = this.buildSky();
    this.composite = this.program(compositeSource);
    this.sceneTexture = this.texture(gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  private texture(wrap: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  private buildSky(): Program {
    return this.program(skySource, `#define OCTAVES ${QUALITY[this.quality].octaves}\n`);
  }

  /** Shaders are written in GLSL ES 1.00 and promoted to 3.00 when WebGL2 is available. */
  private program(fragment: string, defines = ''): Program {
    const gl = this.gl;
    const vsHead = this.isGl2 ? '#version 300 es\n#define attribute in\n#define varying out\n' : '';
    const precision = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
    const fsHead = this.isGl2
      ? `#version 300 es\n${precision}#define varying in\n#define texture2D texture\nout vec4 outColor;\n#define gl_FragColor outColor\n`
      : precision;
    const compile = (type: number, source: string): WebGLShader => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(s)}`);
      }
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vsHead + vertexSource));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsHead + defines + common + fragment));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader link failed: ${gl.getProgramInfoLog(p)}`);
    }
    return new Program(gl, p);
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].maxDpr);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const scale = QUALITY[this.quality].skyScale;
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));
    if (sw !== this.skySize[0] || sh !== this.skySize[1]) {
      const gl = this.gl;
      this.skySize = [sw, sh];
      gl.bindTexture(gl.TEXTURE_2D, this.skyTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.skyTexture, 0);
    }
  }

  /** Panorama geometry: azimuth is linear across the screen, elevation compresses towards the top. */
  view(): { hfov: number; horizon: number; slope: number; top: number } {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const hfov = Math.min(110, Math.max(55, 62 * aspect));
    const horizon = 0.4; // high enough that the scenery feels close
    const top = 72;
    const slope = Math.min(top * 0.9, Math.max(top * 0.45, (hfov * (1 - horizon)) / aspect));
    return { hfov, horizon, slope, top };
  }

  render(f: FrameState): void {
    if (this.lost) return;
    const gl = this.gl;
    this.resize();
    const { scene } = f;
    const view = this.view();
    const { width: w, height: h } = this.canvas;
    const yaw = ((f.yaw % 360) + 360) % 360;

    const shared = {
      uYaw: yaw * RAD,
      uHfov: view.hfov * RAD,
      uHorizonY: view.horizon,
      uElSlope: view.slope * RAD,
      uElTop: view.top * RAD,
      uSunDir: scene.sunDir,
      uSunAlt: scene.sun.alt,
      uOvercast: scene.overcast,
      uStorm: scene.storm,
      uHaze: scene.haze,
      uMoonLight: scene.moonLight,
      uFlash: f.flash,
      uFlashAz: f.flashAz * RAD,
    };

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);

    // Pass 1: sky and clouds.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.skySize[0]!, this.skySize[1]!);
    gl.useProgram(this.sky.handle);
    this.sky.int('uNoise', 0);
    this.sky.set({
      ...shared,
      uSunLight: scene.sunLight,
      uSunLightHigh: scene.sunLightHigh,
      uCover: scene.cover,
      uOffLow: f.cloudOffsets.low,
      uOffMid: f.cloudOffsets.mid,
      uOffHigh: f.cloudOffsets.high,
      uWindDir: f.windDir,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: composite at full resolution.
    const toScreen = (az: number, alt: number): [number, number] => {
      const dAz = ((((az - yaw) % 360) + 540) % 360) - 180;
      const a = view.slope;
      const k = view.top - view.slope;
      const t = alt < 0 ? alt / a : Math.abs(k) < 1e-3 ? alt / a : (-a + Math.sqrt(Math.max(0, a * a + 4 * k * alt))) / (2 * k);
      return [(0.5 + dAz / view.hfov) * w, (view.horizon + t * (1 - view.horizon)) * h];
    };
    const [mx, my, mz] = [scene.moon.az * RAD, scene.moon.alt * RAD, scene.sunDir] as const;
    const right = [Math.cos(mx), 0, -Math.sin(mx)];
    const up = [-Math.sin(my) * Math.sin(mx), Math.cos(my), -Math.sin(my) * Math.cos(mx)];
    const lx = mz[0] * right[0]! + mz[2] * right[2]!;
    const ly = mz[0] * up[0]! + mz[1] * up[1]! + mz[2] * up[2]!;
    const len = Math.hypot(lx, ly) || 1;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.composite.handle);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.skyTexture);
    gl.activeTexture(gl.TEXTURE0);
    this.composite.int('uNoise', 0);
    this.composite.int('uSky', 1);
    this.composite.int('uScene', 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
    gl.activeTexture(gl.TEXTURE0);

    const sunOnScreen = toScreen(scene.sun.az, scene.sun.alt);
    // Rays only make sense while the sun is near the view; fade them out off to the sides.
    const offAxis = Math.abs(sunOnScreen[0] / w - 0.5);
    this.composite.set({
      ...shared,
      uResolution: [w, h],
      uTime: f.time % 3600,
      uYawFree: f.yaw * RAD,
      uToEquatorial: scene.toEquatorial,
      uStarVis: scene.starVis,
      uSunPos: sunOnScreen,
      uSunDisk: [1, 0.35 + 0.63 * Math.sqrt(scene.sunLight[1]), 0.15 + 0.77 * Math.sqrt(scene.sunLight[2])],
      uSunVis: Math.min(1, Math.max(0, (scene.sun.alt + 1.2) / 1.7)) * (1 - scene.overcast * 0.9),
      uMoonPos: toScreen(scene.moon.az, scene.moon.alt),
      uMoonLimb: [lx / len, ly / len],
      uMoonPhase: scene.moon.phaseAngle * RAD,
      uMoonVis: (scene.moon.alt > -1 ? 1 : 0) * (1 - scene.overcast * 0.85),
      uDiscRadius: Math.max(7, Math.min(w, h) * 0.017),
      uRays: scene.rays * Math.max(0, 1 - Math.max(0, offAxis - 0.5) * 2),
      uRain: scene.rain,
      uSnow: scene.snow,
      uPhoto: this.photo ? 1 : 0,
      uSceneTop: (this.photo?.top ?? 1) * RAD,
      uSceneBottom: (this.photo?.bottom ?? 0) * RAD,
      uGlass: this.glass ? scene.rain : 0,
      uSlant: Math.max(-0.7, Math.min(0.7, ((f.windDir[0] * Math.cos(yaw * RAD) - f.windDir[1] * Math.sin(yaw * RAD)) * f.windSpeed) / 55)),
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

