/** Procedural soundscape: every sound is synthesised, no audio files. */

export interface SoundState {
  windKmh: number;
  /** Rain intensity 0..1. */
  rain: number;
  /** 0..1, how much the calm clear-night hush applies. */
  night: number;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));

type NoiseColour = 'white' | 'pink' | 'brown';

function noiseBuffer(ctx: BaseAudioContext, colour: NoiseColour, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const fade = Math.floor(ctx.sampleRate * 0.1);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(length + fade);
    let b0 = 0, b1 = 0, b2 = 0, brown = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      if (colour === 'white') raw[i] = white * 0.5;
      else if (colour === 'pink') {
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        raw[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
      } else {
        brown = (brown + 0.02 * white) / 1.02;
        raw[i] = brown * 3.2;
      }
    }
    const data = buffer.getChannelData(ch);
    data.set(raw.subarray(0, length));
    // Crossfade the tail into the head so the loop has no click.
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[i] = raw[i]! * Math.sqrt(t) + raw[length + i]! * Math.sqrt(1 - t);
    }
  }
  return buffer;
}

/** Sparse, decaying ticks: the texture of individual drops. */
function dropletBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let n = 0; n < seconds * 260; n++) {
      const start = Math.floor(Math.random() * data.length);
      const amp = Math.pow(Math.random(), 3);
      const tau = ctx.sampleRate * (0.001 + Math.random() * 0.004);
      for (let i = 0; i < tau * 5; i++) {
        const j = (start + i) % data.length;
        data[j] = data[j]! + (Math.random() * 2 - 1) * amp * Math.exp(-i / tau);
      }
    }
  }
  return buffer;
}

interface Graph {
  master: GainNode;
  windGain: GainNode;
  windFilter: BiquadFilterNode;
  gustDepth: GainNode;
  whistleGain: GainNode;
  washGain: GainNode;
  dropGain: GainNode;
  nightGain: GainNode;
  brown: AudioBuffer;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private graph: Graph | null = null;
  private volume: number;
  private suspendTimer: number | undefined;
  enabled = false;

  constructor(volume = 0.6, private createContext: () => AudioContext = () => new AudioContext()) {
    this.volume = clamp(volume);
  }

  /** Must be called from a user gesture the first time (autoplay policy). */
  async enable(): Promise<void> {
    this.enabled = true;
    window.clearTimeout(this.suspendTimer);
    if (!this.ctx) {
      this.ctx = this.createContext();
      this.graph = this.build(this.ctx);
    }
    await this.ctx.resume();
    if (this.enabled) this.ramp(this.graph!.master.gain, this.volume * this.volume, 0.6);
  }

  disable(): void {
    this.enabled = false;
    if (!this.ctx || !this.graph) return;
    this.ramp(this.graph.master.gain, 0, 0.15);
    this.suspendTimer = window.setTimeout(() => void this.ctx?.suspend(), 900);
  }

  setVolume(v: number): void {
    this.volume = clamp(v);
    if (this.enabled && this.graph) this.ramp(this.graph.master.gain, this.volume * this.volume, 0.08);
  }

  update(state: SoundState): void {
    const g = this.graph;
    if (!g || !this.enabled) return;
    const wind = clamp(state.windKmh / 60);
    this.ramp(g.windGain.gain, 0.05 + wind * 0.55, 1);
    this.ramp(g.windFilter.frequency, 180 + wind * 900, 1);
    this.ramp(g.gustDepth.gain, 80 + wind * 420, 1);
    this.ramp(g.whistleGain.gain, Math.max(0, wind - 0.35) * 0.09, 1.5);
    const rain = clamp(state.rain);
    this.ramp(g.washGain.gain, rain > 0 ? 0.04 + rain * 0.22 : 0, 0.8);
    this.ramp(g.dropGain.gain, Math.pow(rain, 1.3) * 0.9, 0.8);
    this.ramp(g.nightGain.gain, clamp(state.night) * 0.05, 3);
  }

  /** A distant roll, `delay` seconds after the flash. */
  thunder(delay: number, strength: number): void {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g || !this.enabled) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = g.brown;
    src.loop = true;
    src.playbackRate.value = 0.6 + Math.random() * 0.3;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(70, t + 5);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.9 * strength, t + 0.18);
    env.gain.exponentialRampToValueAtTime(0.3 * strength, t + 0.9);
    env.gain.exponentialRampToValueAtTime(0.55 * strength, t + 1.4); // second rumble
    env.gain.exponentialRampToValueAtTime(0.0001, t + 6.5);
    src.connect(filter).connect(env).connect(g.master);
    src.start(t, Math.random() * 4);
    src.stop(t + 6.6);
    src.onended = () => env.disconnect();
  }

  private ramp(param: AudioParam, value: number, timeConstant: number): void {
    param.setTargetAtTime(value, this.ctx!.currentTime, timeConstant / 3);
  }

  private build(ctx: AudioContext): Graph {
    const gain = (value: number, to: AudioNode | AudioParam): GainNode => {
      const node = ctx.createGain();
      node.gain.value = value;
      if (to instanceof AudioParam) node.connect(to);
      else node.connect(to);
      return node;
    };
    const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode): BiquadFilterNode => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      node.connect(to);
      return node;
    };
    const loop = (buffer: AudioBuffer, ...to: AudioNode[]): void => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      for (const node of to) src.connect(node);
      src.start(0, Math.random() * buffer.duration);
    };
    const lfo = (frequency: number, to: AudioNode): void => {
      const osc = ctx.createOscillator();
      osc.frequency.value = frequency;
      osc.connect(to);
      osc.start();
    };

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.connect(ctx.destination);
    const master = gain(0, limiter);

    const pink = noiseBuffer(ctx, 'pink', 9);
    const brown = noiseBuffer(ctx, 'brown', 11);
    const white = noiseBuffer(ctx, 'white', 4);

    // Wind: filtered noise, gusting via slow incommensurate LFOs.
    const windGain = gain(0, master);
    const gust = gain(1, windGain);
    const windFilter = filter('lowpass', 300, 0.7, gust);
    loop(brown, windFilter);
    loop(pink, gain(0.35, windFilter));
    const gustDepth = gain(100, windFilter.frequency);
    const swell = gain(0.28, gust.gain);
    lfo(0.071, gustDepth);
    lfo(0.113, swell);
    lfo(0.197, gain(0.5, gustDepth));
    const whistleGain = gain(0, gust);
    const whistle = filter('bandpass', 680, 9, whistleGain);
    loop(pink, whistle);
    lfo(0.089, gain(140, whistle.frequency));

    // Rain: a soft high wash plus a droplet texture.
    const washGain = gain(0, master);
    loop(white, filter('highpass', 1400, 0.5, filter('lowpass', 7500, 0.5, washGain)));
    const dropGain = gain(0, master);
    loop(dropletBuffer(ctx, 7), filter('bandpass', 2400, 0.8, dropGain));

    // Night: a warm hush with a barely-there airy tone.
    const nightGain = gain(0, master);
    loop(pink, filter('lowpass', 260, 0.4, nightGain));
    const breathe = gain(0.5, nightGain);
    loop(pink, filter('bandpass', 1150, 14, breathe));
    lfo(0.043, gain(0.35, breathe.gain));

    return { master, windGain, windFilter, gustDepth, whistleGain, washGain, dropGain, nightGain, brown };
  }
}
