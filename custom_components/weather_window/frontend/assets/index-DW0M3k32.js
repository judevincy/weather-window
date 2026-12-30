(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var ct=e=>Math.min(1,Math.max(0,e));function ot(e,t,n){let r=Math.floor(e.sampleRate*n),i=Math.floor(e.sampleRate*.1),a=e.createBuffer(2,r,e.sampleRate);for(let e=0;e<2;e++){let n=new Float32Array(r+i),o=0,s=0,c=0,l=0;for(let e=0;e<n.length;e++){let r=Math.random()*2-1;t===`white`?n[e]=r*.5:t===`pink`?(o=.99765*o+r*.099046,s=.963*s+r*.2965164,c=.57*c+r*1.0526913,n[e]=(o+s+c+r*.1848)*.11):(l=(l+.02*r)/1.02,n[e]=l*3.2)}let u=a.getChannelData(e);u.set(n.subarray(0,r));for(let e=0;e<i;e++){let t=e/i;u[e]=n[e]*Math.sqrt(t)+n[r+e]*Math.sqrt(1-t)}}return a}var e=class{createContext;ctx=null;graph=null;volume;suspendTimer;enabled=!1;constructor(e=.6,t=()=>new AudioContext){this.createContext=t,this.volume=ct(e)}async enable(){this.enabled=!0,window.clearTimeout(this.suspendTimer),this.ctx||(this.ctx=this.createContext(),this.graph=this.build(this.ctx)),await this.ctx.resume(),this.enabled&&this.ramp(this.graph.master.gain,this.volume*this.volume,.6)}disable(){this.enabled=!1,this.ctx&&this.graph&&(this.ramp(this.graph.master.gain,0,.15),this.suspendTimer=window.setTimeout(()=>void this.ctx?.suspend(),900))}setVolume(e){this.volume=ct(e),this.enabled&&this.graph&&this.ramp(this.graph.master.gain,this.volume*this.volume,.08)}update(e){let t=this.graph;if(!t||!this.enabled)return;let n=ct(e.windKmh/60);this.ramp(t.windGain.gain,.05+n*.55,1),this.ramp(t.windFilter.frequency,180+n*900,1),this.ramp(t.gustDepth.gain,80+n*420,1),this.ramp(t.whistleGain.gain,Math.max(0,n-.35)*.09,1.5);let r=ct(e.rain);this.ramp(t.washGain.gain,r>0?.04+r*.22:0,.8),this.ramp(t.dropGain.gain,r**1.3*.9,.8),this.ramp(t.nightGain.gain,ct(e.night)*.05,3)}thunder(e,t){let n=this.ctx,r=this.graph;if(!n||!r||!this.enabled)return;let i=n.currentTime+e,a=n.createBufferSource();a.buffer=r.brown,a.loop=!0,a.playbackRate.value=.6+Math.random()*.3;let o=n.createBiquadFilter();o.type=`lowpass`,o.frequency.setValueAtTime(420,i),o.frequency.exponentialRampToValueAtTime(70,i+5);let s=n.createGain();s.gain.setValueAtTime(1e-4,i),s.gain.exponentialRampToValueAtTime(.9*t,i+.18),s.gain.exponentialRampToValueAtTime(.3*t,i+.9),s.gain.exponentialRampToValueAtTime(.55*t,i+1.4),s.gain.exponentialRampToValueAtTime(1e-4,i+6.5),a.connect(o).connect(s).connect(r.master),a.start(i,Math.random()*4),a.stop(i+6.6),a.onended=()=>s.disconnect()}ramp(e,t,n){e.setTargetAtTime(t,this.ctx.currentTime,n/3)}build(e){let t=(t,n)=>{let r=e.createGain();return r.gain.value=t,n instanceof AudioParam,r.connect(n),r},n=(t,n,r,i)=>{let a=e.createBiquadFilter();return a.type=t,a.frequency.value=n,a.Q.value=r,a.connect(i),a},r=(t,...n)=>{let r=e.createBufferSource();r.buffer=t,r.loop=!0;for(let e of n)r.connect(e);r.start(0,Math.random()*t.duration)},i=(t,n)=>{let r=e.createOscillator();r.frequency.value=t,r.connect(n),r.start()},a=e.createDynamicsCompressor();a.threshold.value=-12,a.connect(e.destination);let o=t(0,a),s=ot(e,`pink`,9),c=ot(e,`brown`,11),l=ot(e,`white`,4),u=t(0,o),d=t(1,u),f=n(`lowpass`,300,.7,d);r(c,f),r(s,t(.35,f));let p=t(100,f.frequency),m=t(.28,d.gain);i(.071,p),i(.113,m),i(.197,t(.5,p));let h=t(0,d),g=n(`bandpass`,680,9,h);r(s,g),i(.089,t(140,g.frequency));let _=t(0,o);r(l,n(`highpass`,1400,.5,n(`lowpass`,7500,.5,_)));let v=t(0,o);r(function(e,t){let n=e.createBuffer(2,Math.floor(e.sampleRate*t),e.sampleRate);for(let r=0;r<2;r++){let i=n.getChannelData(r);for(let n=0;n<t*260;n++){let t=Math.floor(Math.random()*i.length),n=Math.random()**3,r=e.sampleRate*(.001+Math.random()*.004);for(let e=0;e<r*5;e++){let a=(t+e)%i.length;i[a]=i[a]+(Math.random()*2-1)*n*Math.exp(-e/r)}}}return n}(e,7),n(`bandpass`,2400,.8,v));let y=t(0,o);r(s,n(`lowpass`,260,.4,y));let b=t(.5,y);return r(s,n(`bandpass`,1150,14,b)),i(.043,t(.35,b.gain)),{master:o,windGain:u,windFilter:f,gustDepth:p,whistleGain:h,washGain:_,dropGain:v,nightGain:y,brown:c}}},lt=[{name:`Reykjavik`,lat:64.1466,lon:-21.9426},{name:`Tokyo`,lat:35.6762,lon:139.6503},{name:`Atacama Desert`,lat:-23.8634,lon:-69.1328},{name:`Scottish Highlands`,lat:57.12,lon:-4.71},{name:`Singapore`,lat:1.3521,lon:103.8198}],i=[`none`,`cottage`,`sash`,`modern`],a=`weather-window:settings`,o=e=>!!e&&Number.isFinite(e.lat)&&Number.isFinite(e.lon)&&Math.abs(e.lat)<=90&&Math.abs(e.lon)<=180&&typeof e.name==`string`;function s(e,t=``){let n=e.get(`${t}lat`),r=e.get(`${t}lon`);if(!n||!r)return;let i=(e.get(`${t}name`)??`${n}, ${r}`).slice(0,60),a={lat:Number(n),lon:Number(r),name:i};return o(a)?a:void 0}var c=()=>s(new URLSearchParams(location.hash.slice(1)),`home_`);function l(){try{return JSON.parse(localStorage.getItem(a)??`{}`)}catch{return{}}}function u(e){try{localStorage.setItem(a,JSON.stringify({...l(),...e}))}catch{}}var d=Math.PI/180,f=180/Math.PI,p=e=>(e%360+360)%360,m=(e,t,n)=>Math.min(n,Math.max(t,e)),h=e=>e/864e5+2440587.5-2451545,g=(e,t)=>p(280.46061837+360.98564736629*h(e)+t);function _(e,t,n){let r=(23.439291-356e-9*n)*d,i=e*d,a=t*d,o=Math.atan2(Math.sin(i)*Math.cos(r)-Math.tan(a)*Math.sin(r),Math.cos(i)),s=Math.asin(Math.sin(a)*Math.cos(r)+Math.cos(a)*Math.sin(r)*Math.sin(i));return{ra:p(o*f),dec:s*f}}function v(e,t,n){let r=(n-e.ra)*d,i=t*d,a=e.dec*d,o=Math.asin(Math.sin(i)*Math.sin(a)+Math.cos(i)*Math.cos(a)*Math.cos(r));return{az:p(Math.atan2(-Math.cos(a)*Math.sin(r),Math.sin(a)*Math.cos(i)-Math.cos(a)*Math.cos(r)*Math.sin(i))*f),alt:o*f}}function y(e){let t=e.az*d,n=e.alt*d;return[Math.cos(n)*Math.sin(t),Math.sin(n),Math.cos(n)*Math.cos(t)]}function b(e,t,n){let r=h(e),i=p(357.529+.98560028*r)*d,a=p(p(280.459+.98564736*r)+1.915*Math.sin(i)+.02*Math.sin(2*i));return{...v(_(a,0,r),t,g(e,n)),lambda:a}}var x=(e,t,n)=>{let r=m((n-e)/(t-e),0,1);return r*r*(3-2*r)};function ee(e){let t=Math.max(e,0),n=1/(Math.sin(t*d)+.50572*(t+6.07995)**-1.6364),r=x(-4,2,e);return[.046,.108,.265].map(e=>Math.exp(-(e+.025)*n*.42)*r)}var te=(e,t)=>{let n=e[0]*.3+e[1]*.55+e[2]*.15;return e.map(e=>e+(n-e)*t)},S=`attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,ne=`// Shared by both passes: camera mapping, noise, and the analytic atmosphere.
#define PI 3.14159265359

uniform sampler2D uNoise;   // 256x256 tileable random values, generated at startup
uniform float uYaw;         // view centre azimuth, radians clockwise from north
uniform float uHfov;        // horizontal field of view, radians
uniform float uHorizonY;    // screen height (0..1) of elevation 0
uniform float uElSlope;     // radians of elevation per unit of t at the horizon
uniform float uElTop;       // elevation at the top edge, radians

uniform vec3 uSunDir;       // world space: x east, y up, z north
uniform float uSunAlt;      // degrees
uniform float uOvercast;
uniform float uStorm;
uniform float uHaze;
uniform float uMoonLight;   // 0..1, moon above horizon times illuminated fraction

varying vec2 vUv;

float elevationAt(float y) {
  float t = (y - uHorizonY) / (1.0 - uHorizonY);
  return t < 0.0 ? uElSlope * t : t * (uElSlope + (uElTop - uElSlope) * t);
}

vec3 dirFrom(float az, float el) {
  return vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uNoise, (i + f + 0.5) / 256.0).r;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Single-scattering approximation: Rayleigh + Mie along a flat-atmosphere airmass.
const vec3 TAU_R = vec3(0.046, 0.108, 0.265);
const float TAU_M = 0.025;

float airmass(float sinEl) {
  float el = degrees(asin(clamp(sinEl, 0.0, 1.0)));
  return 1.0 / (clamp(sinEl, 0.0, 1.0) + 0.50572 * pow(el + 6.07995, -1.6364));
}

vec3 skyColor(vec3 dir) {
  float sinEl = max(dir.y, 0.0);
  float mu = dot(dir, uSunDir);
  float low = exp(-sinEl * 3.5);                    // 1 at the horizon
  float toward = 0.5 + 0.5 * mu;

  // Sunlight reddens with its own airmass; less so high up and away from the sun.
  float sunMass = airmass(max(sin(radians(uSunAlt)), 0.0));
  sunMass *= mix(0.12, 0.55, low) * mix(0.55, 1.0, toward * toward);
  vec3 sunT = exp(-(TAU_R + TAU_M) * sunMass);

  float viewMass = airmass(sinEl);
  float pr = 0.75 * (1.0 + mu * mu);
  float g = 0.76;
  float pm = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  vec3 beta = TAU_R + TAU_M;
  vec3 scatter = (TAU_R * pr + TAU_M * pm * 0.55) / beta * (1.0 - exp(-beta * viewMass * 1.15));
  // Long horizontal paths lose some blue again.
  scatter *= exp(-TAU_R * viewMass * 0.045);

  float lit = smoothstep(-11.0, 6.0, uSunAlt);
  vec3 col = sunT * scatter * lit * lit * 1.35;
  col = pow(1.0 - exp(-col * 1.25), vec3(1.0 / 1.75));

  // Twilight: ozone blue overhead, a warm band hugging the sun's side of the horizon.
  float twi = smoothstep(-16.0, -4.0, uSunAlt) * (1.0 - smoothstep(-2.0, 10.0, uSunAlt));
  col += mix(vec3(0.035, 0.065, 0.17), vec3(0.10, 0.10, 0.19), low) * twi * (1.0 - 0.5 * col.b);
  float glow = smoothstep(-13.0, -2.0, uSunAlt) * (1.0 - smoothstep(0.0, 9.0, uSunAlt));
  vec2 sunH = normalize(uSunDir.xz + vec2(1e-4));
  float azDot = max(dot(normalize(dir.xz + vec2(1e-5)), sunH), 0.0);
  col += vec3(0.62, 0.27, 0.09) * glow * exp(-sinEl * 8.0) * pow(azDot, 3.0) * (1.0 - col.r);

  // Night floor.
  float night = 1.0 - smoothstep(-14.0, 2.0, uSunAlt);
  vec3 nightCol = mix(vec3(0.014, 0.022, 0.055), vec3(0.052, 0.073, 0.128), low);
  nightCol += vec3(0.012, 0.018, 0.032) * uMoonLight;
  col = max(col, nightCol * night);

  // Overcast and storm: desaturated slate.
  float day = smoothstep(-8.0, 12.0, uSunAlt);
  vec3 slate = mix(vec3(0.34, 0.39, 0.46), vec3(0.56, 0.60, 0.65), low);
  slate *= mix(0.07, 1.0, day) * (1.0 - 0.45 * uStorm);
  col = mix(col, slate, uOvercast * 0.95);
  return col;
}
`,re=`// Pass 1 (reduced resolution): atmosphere and the three cloud decks.
// RGB = colour, A = transmittance (how much sun/moon/stars shows through).
uniform vec3 uSunLight;      // direct sunlight colour at low/mid cloud height
uniform vec3 uSunLightHigh;  // same for cirrus, which stays lit after sunset
uniform vec3 uCover;         // low, mid, high (0..1)
uniform vec2 uOffLow;        // wind drift, in noise-tile units
uniform vec2 uOffMid;
uniform vec2 uOffHigh;
uniform vec2 uWindDir;       // unit vector the wind blows towards (east, north)
uniform float uFlash;
uniform float uFlashAz;

#ifndef OCTAVES
#define OCTAVES 5
#endif

// Tileable FBM: the drift offset is scaled by the same integer as each octave.
float fbm(vec2 p, vec2 off, int octaves) {
  float sum = 0.0, amp = 0.5, total = 0.0, freq = 1.0;
  for (int i = 0; i < OCTAVES; i++) {
    if (i >= octaves) break;
    sum += amp * noise((p - off * 256.0) * freq + float(i) * 17.31);
    total += amp;
    amp *= 0.52;
    freq *= 2.0;
  }
  return sum / total;
}

vec2 plane(vec3 dir, float curve) {
  return dir.xz / (max(dir.y, 0.0) + curve);
}

void over(inout vec3 col, inout float trans, vec3 layer, float a) {
  col = mix(col, layer, a);
  trans *= 1.0 - a;
}

void main() {
  float el = elevationAt(vUv.y);
  float az = uYaw + (vUv.x - 0.5) * uHfov;
  vec3 dir = dirFrom(az, el);
  vec3 col = skyColor(dir);
  float trans = 1.0;

  if (dir.y > -0.02) {
    float mu = max(dot(dir, uSunDir), 0.0);
    vec3 zenith = skyColor(vec3(0.0, 1.0, 0.0));
    vec3 horizon = skyColor(normalize(vec3(dir.x, 0.06, dir.z)));
    vec3 ambient = mix(zenith, horizon, 0.45);
    float day = smoothstep(-8.0, 10.0, uSunAlt);
    float farFade = smoothstep(0.0, 0.16, dir.y);
    vec2 sunStep = normalize(uSunDir.xz + vec2(1e-4)) * 0.35;
    float flashHere = uFlash * exp(-pow(sin((az - uFlashAz) * 0.5) * 4.0, 2.0));

    // High: cirrus, stretched along the wind.
    if (uCover.z > 0.01) {
      // Rotate into wind-aligned axes first, so the drift wraps without a seam.
      vec2 p = plane(dir, 0.12) * 2.6;
      vec2 q = vec2(dot(p, uWindDir) * 0.28, dot(p, vec2(-uWindDir.y, uWindDir.x)) * 1.5);
      vec2 moved = q - uOffHigh * 256.0;
      float warp = noise(moved + 31.0);
      float n = fbm(q + vec2(warp * 1.6, warp * 0.8), uOffHigh, 5);
      float fine = noise(vec2(moved.x * 2.0, moved.y * 6.0) + warp * 3.0);
      float th = mix(0.74, 0.30, uCover.z);
      float d = smoothstep(th, th + 0.30, n) * (0.55 + 0.45 * fine);
      vec3 c = ambient * 0.75 + uSunLightHigh * (0.55 + 0.6 * pow(mu, 6.0)) + vec3(0.04) * uMoonLight;
      over(col, trans, mix(horizon, c, farFade), d * 0.78 * smoothstep(0.0, 0.1, dir.y));
    }

    // Mid: altocumulus banks with soft self-shadowing.
    if (uCover.y > 0.01) {
      vec2 p = plane(dir, 0.14) * 3.4;
      float n = fbm(p, uOffMid, 5);
      float puff = fbm(p * 4.0 + 40.0, uOffMid * 4.0, 3);
      float v = n * 0.72 + puff * 0.28;
      float th = mix(0.72, 0.24, uCover.y);
      float d = smoothstep(th, th + 0.17, v);
      if (d > 0.001) {
        float toSun = fbm(p + sunStep, uOffMid, 4) * 0.72 + puff * 0.28;
        float lit = clamp(0.55 + (v - toSun) * 4.0, 0.0, 1.0);
        vec3 shade = ambient * mix(0.82, 0.55, uOvercast);
        vec3 bright = ambient * 0.75 + uSunLight * 0.62 * (1.0 - 0.7 * uOvercast) + vec3(0.05) * uMoonLight;
        vec3 c = mix(shade, bright, lit) * (1.0 - 0.3 * uStorm);
        c += uSunLight * pow(mu, 10.0) * (1.0 - d) * 0.5 * (1.0 - uOvercast);
        c += vec3(0.55, 0.62, 0.85) * flashHere * d * puff;
        over(col, trans, mix(horizon, c, farFade), d * mix(0.86, 0.97, uCover.y) * smoothstep(0.0, 0.07, dir.y));
      }
    }

    // Low: heavy cumulus / stratus, silver-lined, dark underneath.
    if (uCover.x > 0.01) {
      vec2 p = plane(dir, 0.18) * 2.1;
      float n = fbm(p, uOffLow, 5);
      float billow = fbm(p * 3.0 + 9.0, uOffLow * 3.0, 4);
      float v = n * 0.78 + billow * 0.22;
      float th = mix(0.73, 0.22, uCover.x);
      float d = smoothstep(th, th + 0.13, v);
      if (d > 0.001) {
        float toSun = fbm(p + sunStep, uOffLow, 4) * 0.78 + billow * 0.22;
        float lit = clamp(0.5 + (v - toSun) * 3.5, 0.0, 1.0);
        float thick = smoothstep(th + 0.04, th + 0.34, v);
        vec3 bright = ambient * 0.72 + uSunLight * 0.75 * (1.0 - 0.75 * uOvercast) + vec3(0.06) * uMoonLight;
        vec3 under = ambient * vec3(0.50, 0.53, 0.62) + vec3(0.012) * day;
        vec3 c = mix(bright, under, clamp(thick * 0.85 + (1.0 - lit) * 0.35, 0.0, 1.0));
        c = mix(c, ambient * (0.62 + 0.45 * billow), uOvercast * 0.65) * (1.0 - 0.45 * uStorm);
        // Forward scattering through thin edges.
        float rim = d * (1.0 - thick);
        c += uSunLight * rim * (pow(mu, 7.0) * 1.1 + pow(mu, 60.0) * 1.2) * (1.0 - uOvercast);
        c += vec3(0.62, 0.68, 0.9) * flashHere * (0.35 + billow) * d;
        over(col, trans, mix(horizon, c, farFade), d * 0.97 * smoothstep(-0.005, 0.05, dir.y));
      }
    }
    col += vec3(0.10, 0.12, 0.18) * flashHere * (0.4 + uCover.y);
  }

  // Aerial perspective: humidity and poor visibility pool near the horizon.
  float fog = uHaze * mix(exp(-max(dir.y, 0.0) * 5.0), 1.0, uHaze * uHaze * 0.85);
  if (fog > 0.001) {
    float day = smoothstep(-8.0, 12.0, uSunAlt);
    vec3 fogCol = mix(skyColor(normalize(vec3(dir.x, 0.02, dir.z))), vec3(0.60, 0.63, 0.67) * mix(0.09, 1.0, day), 0.5 * uHaze);
    col = mix(col, fogCol, fog * 0.92);
    trans *= 1.0 - fog * 0.85;
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), trans);
}
`,ie=`// Pass 2 (full resolution): stars, sun, moon, sun shafts, terrain and precipitation.
uniform sampler2D uSky;
uniform vec2 uResolution;
uniform float uTime;
uniform float uYawFree;       // unwrapped yaw, for parallax between ridge layers
uniform mat3 uToEquatorial;
uniform float uStarVis;
uniform vec2 uSunPos;         // pixels
uniform vec3 uSunDisk;        // colour
uniform float uSunVis;
uniform vec2 uMoonPos;        // pixels
uniform vec2 uMoonLimb;       // screen direction towards the lit limb
uniform float uMoonPhase;     // phase angle, radians (0 = full)
uniform float uMoonVis;
uniform float uDiscRadius;    // pixels
uniform float uRays;
uniform float uRain;
uniform float uSnow;
uniform float uSlant;         // horizontal drift per unit fall, screen space
uniform float uFlash;
uniform float uFlashAz;
uniform sampler2D uScene;
uniform float uPhoto;
uniform float uSceneTop;      // radians
uniform float uSceneBottom;
uniform float uGlass;

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// One star per 3D cell of the celestial sphere. Sizes are computed in pixels so
// that stars stay round despite the panoramic mapping.
vec3 starLayer(vec3 e, vec3 dir, float scale, float density, float gain, vec2 pxPerRad) {
  vec3 cell = floor(e * scale);
  vec3 h = hash33(cell);
  if (h.x > density) return vec3(0.0);
  vec3 star = normalize(cell + 0.2 + 0.6 * hash33(cell + 71.7));
  vec3 diff = (star - e) * uToEquatorial;   // back to world space
  vec3 right = normalize(vec3(dir.z, 0.0, -dir.x));
  vec3 up = cross(dir, right);
  vec2 px = vec2(dot(diff, right) / max(length(dir.xz), 0.05), dot(diff, up)) * pxPerRad;
  float mag = pow(h.y, 7.0);                // many faint, few bright
  float size = 0.55 + 1.3 * mag;
  float core = exp(-dot(px, px) / (size * size));
  float twinkle = 1.0 + 0.22 * sin(uTime * (1.5 + 3.0 * h.z) + h.z * 40.0) * (1.0 - dir.y);
  vec3 tint = h.z < 0.5 ? mix(vec3(1.0, 0.82, 0.66), vec3(1.0), h.z * 2.0)
                        : mix(vec3(1.0), vec3(0.72, 0.82, 1.0), h.z * 2.0 - 1.0);
  return tint * core * (0.22 + 1.1 * mag) * gain * twinkle;
}

vec3 milkyWay(vec3 e) {
  const vec3 POLE = vec3(-0.8677, -0.1981, 0.4560);   // galactic north
  const vec3 CORE = vec3(-0.0549, -0.8734, -0.4838);  // Sagittarius
  float lat = dot(e, POLE);
  float band = exp(-lat * lat * 22.0);
  if (band < 0.02) return vec3(0.0);
  vec2 p = e.xy * 14.0 + e.z * vec2(9.0, -7.0);
  float n = noise(p) * 0.6 + noise(p * 2.7 + 5.0) * 0.4;
  float dust = smoothstep(0.45, 0.72, noise(p * 1.6 + 19.0)) * exp(-lat * lat * 120.0);
  float core = 1.0 + 1.6 * pow(max(dot(e, CORE), 0.0), 5.0);
  return vec3(0.055, 0.062, 0.088) * band * (0.35 + 1.2 * n * n) * core * (1.0 - 0.6 * dust);
}

vec3 moon(vec3 col, float trans, out float cover) {
  vec2 q = (gl_FragCoord.xy - uMoonPos) / uDiscRadius;
  float r = length(q);
  cover = 0.0;
  if (uMoonVis <= 0.0 || r > 9.0) return col;
  float vis = uMoonVis * trans;
  float night = 1.0 - smoothstep(-8.0, 6.0, uSunAlt);
  col += vec3(0.55, 0.62, 0.75) * exp(-r * 0.75) * 0.16 * uMoonLight * night * (0.3 + 0.7 * trans);
  float edge = clamp((1.0 - r) * uDiscRadius + 0.5, 0.0, 1.0);
  if (edge <= 0.0) return col;
  // Sphere normal in a frame whose x axis points at the sun.
  vec2 lx = uMoonLimb;
  vec3 n = vec3(dot(q, lx), dot(q, vec2(-lx.y, lx.x)), sqrt(max(0.0, 1.0 - r * r)));
  vec3 light = vec3(sin(uMoonPhase), 0.0, cos(uMoonPhase));
  float lit = smoothstep(-0.04, 0.12, dot(n, light));
  float maria = noise(q * 2.3 + 11.0) * 0.65 + noise(q * 6.0 + 3.0) * 0.35;
  float albedo = 0.98 - 0.30 * smoothstep(0.42, 0.68, maria);
  float limb = 0.82 + 0.18 * n.z;
  vec3 surface = vec3(0.93, 0.92, 0.87) * albedo * limb;
  vec3 earthshine = vec3(0.07, 0.085, 0.12) * albedo * (0.5 + 0.5 * cos(uMoonPhase + PI)) * night;
  vec3 day = col + surface * lit * (1.0 - col) * 0.85;
  vec3 dark = max(col, mix(earthshine, surface, lit));
  cover = edge * vis;
  return mix(col, mix(day, dark, night), edge * vis);
}

// --- terrain ---------------------------------------------------------------

float ridge(float az, float radius, float seed) {
  vec2 c = vec2(cos(az), sin(az)) * radius + seed;
  float a = noise(c);
  float b = noise(c * 2.0 + 13.0);
  float d = noise(c * 4.0 + 29.0);
  float e = noise(c * 9.0 + 47.0);
  return a * 0.58 + b * 0.27 + d * 0.11 + e * 0.04;
}

vec3 terrain(vec3 col, float el, float az, float slope, vec3 haze) {
  float day = smoothstep(-10.0, 15.0, uSunAlt);
  vec3 nearCol = mix(vec3(0.012, 0.017, 0.030), vec3(0.075, 0.095, 0.125), day);
  float pxPerRad = uResolution.y / slope;
  for (int i = 0; i < 5; i++) {
    float f = float(i) / 4.0;                      // 0 far .. 1 near
    float a = az + uYawFree * 0.09 * f;            // nearer layers slide faster
    float radius = mix(5.0, 2.2, f);
    float n = ridge(a, radius, 7.0 + float(i) * 23.0);
    float base = mix(0.2, -8.2, pow(f, 0.85));
    float amp = mix(5.6, 4.4, f);
    float top = base + (n - 0.3) * amp + (i == 0 ? pow(noise(vec2(cos(a), sin(a)) * 2.4 + 90.0), 3.0) * 6.0 : 0.0);
    if (i >= 3) {                                  // conifer fringe on near ridges
      float cellAz = a * (i == 3 ? 520.0 : 330.0);
      float h = hash12(vec2(floor(cellAz), float(i)));
      float stand = smoothstep(0.46, 0.66, noise(vec2(cos(a), sin(a)) * 7.0 + float(i) * 5.0));
      top += (1.0 - abs(fract(cellAz) - 0.5) * 2.0) * (0.15 + 0.5 * h) * stand * (i == 3 ? 0.8 : 1.3);
    }
    float below = radians(top) - el;
    float mask = clamp(below * pxPerRad + 0.5, 0.0, 1.0);
    if (mask <= 0.0) continue;
    float depth = mix(0.72, 0.04, pow(f, 0.7));
    depth = mix(depth, 0.97, uHaze * (1.0 - f * 0.55));
    vec3 layer = mix(nearCol, haze, depth);
    // Valley mist gathers below each crest, separating the layers.
    float mist = smoothstep(0.0, radians(5.0), below) * (1.0 - f) * (0.16 + 0.3 * uHaze);
    layer = mix(layer, haze, mist);
    // Skylight along the crest.
    layer += haze * exp(-below * pxPerRad * 0.35) * 0.05;
    layer += vec3(0.25, 0.28, 0.4) * uFlash * exp(-pow(sin((az - uFlashAz) * 0.5) * 3.0, 2.0)) * (1.0 - f) * 0.35;
    col = mix(col, layer, mask);
  }
  return col;
}

// Drawn ridges are stretched vertically so they loom nearer.
const float RELIEF = 1.8;

// Photo cut-out, relit for the time of day and weather.
vec3 scenery(vec3 col, float el, float az, vec3 haze) {
  float v = (uSceneTop - el) / (uSceneTop - uSceneBottom);
  if (v <= 0.0) return col;
  vec4 p = texture2D(uScene, vec2(fract(az / (2.0 * PI)), min(v, 0.999)));
  float day = smoothstep(-9.0, 12.0, uSunAlt);
  float golden = smoothstep(-6.0, 2.0, uSunAlt) * (1.0 - smoothstep(4.0, 18.0, uSunAlt)) * (1.0 - uOvercast);
  float lum = dot(p.rgb, vec3(0.3, 0.55, 0.15));
  vec3 lit = mix(p.rgb, vec3(lum), uOvercast * 0.35 + (1.0 - day) * 0.5);
  lit *= mix(vec3(0.19, 0.245, 0.4), vec3(1.0 - 0.28 * uOvercast - 0.2 * uStorm), day);
  lit *= mix(vec3(1.0), vec3(1.18, 0.9, 0.68), golden);
  lit += vec3(0.25, 0.28, 0.4) * uFlash * 0.3;
  float far = smoothstep(-0.2, 0.05, el);
  lit = mix(lit, haze, uHaze * (0.25 + 0.6 * far));
  return mix(col, lit, p.a);
}

// Beads and trickles on the window pane; each bends the light a little.
float droplets(vec2 p, float cells, float amount, float seed) {
  vec2 g = p * cells;
  g.y += uTime * 0.02 * cells * step(0.85, hash12(vec2(floor(g.x), seed)));
  vec2 id = floor(g);
  float h = hash12(id + seed);
  if (h > amount) return 0.0;
  vec2 q = fract(g) - 0.5 - 0.25 * vec2(sin(h * 91.0), cos(h * 47.0));
  float r = 0.07 + 0.13 * fract(h * 17.0);
  float d = length(q * vec2(1.0, 0.85));
  return smoothstep(r, r * 0.7, d) * (0.35 + 0.65 * smoothstep(-r, r, -q.y));
}

// --- precipitation -----------------------------------------------------------

float rainLayer(vec2 p, float columns, float speed, float len, float amount, float seed) {
  p.x += p.y * uSlant;
  float x = p.x * columns;
  float h = hash12(vec2(floor(x), seed));
  float y = p.y * columns * 0.09 + uTime * speed * (0.85 + 0.3 * h) + h * 19.0;
  float drop = hash12(vec2(floor(x), floor(y) + seed));
  if (drop > amount) return 0.0;
  float fx = abs(fract(x) - 0.2 - 0.6 * fract(drop * 37.0));
  float line = smoothstep(0.09, 0.0, fx);
  float fy = fract(y);
  return line * smoothstep(0.0, len, fy) * smoothstep(len * 1.15, len, fy);
}

float snowLayer(vec2 p, float cells, float speed, float amount, float seed) {
  p.x += p.y * uSlant * 1.6;
  vec2 g = p * cells;
  g.y += uTime * speed;
  vec2 id = floor(g);
  float h = hash12(id + seed);
  if (h > amount) return 0.0;
  vec2 centre = vec2(0.5) + 0.28 * vec2(sin(uTime * (0.5 + h) + h * 40.0), cos(h * 91.0));
  float radius = 0.05 + 0.08 * fract(h * 13.0);
  return smoothstep(radius, radius * 0.25, length(fract(g) - centre));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec4 sky = texture2D(uSky, vUv);
  vec3 col = sky.rgb;
  float trans = sky.a;

  float el = elevationAt(vUv.y);
  float az = uYaw + (vUv.x - 0.5) * uHfov;
  vec3 dir = dirFrom(az, el);
  float t = max((vUv.y - uHorizonY) / (1.0 - uHorizonY), 0.0);
  float slope = (uElSlope + 2.0 * (uElTop - uElSlope) * t) / (1.0 - uHorizonY);

  float moonCover;
  col = moon(col, trans, moonCover);

  if (uStarVis > 0.001 && dir.y > 0.0) {
    vec3 e = uToEquatorial * dir;
    vec2 pxPerRad = vec2(uResolution.x / uHfov, uResolution.y / slope);
    vec3 stars = starLayer(e, dir, 55.0, 0.16, 1.0, pxPerRad)
               + starLayer(e, dir, 130.0, 0.14, 0.6, pxPerRad)
               + milkyWay(e);
    float fade = smoothstep(0.0, 0.14, dir.y) * trans * trans * (1.0 - moonCover);
    col += stars * uStarVis * fade * (1.0 - col);
  }

  // Sun disc with a tight aureole.
  if (uSunVis > 0.0) {
    float r = length(frag - uSunPos) / uDiscRadius;
    float disc = clamp((1.0 - r) * uDiscRadius + 0.5, 0.0, 1.0);
    float through = uSunVis * trans * trans;
    col += uSunDisk * (exp(-r * 0.9) * 0.55 + exp(-r * 0.22) * 0.16) * uSunVis * (0.15 + 0.85 * trans) * (1.0 - col * 0.5);
    col = mix(col, min(uSunDisk * 1.25 + 0.25, 1.0), disc * through);
  }

  // Crepuscular rays: march towards the sun through the cloud transmittance.
  if (uRays > 0.001) {
    vec2 sunUv = uSunPos / uResolution;
    vec2 delta = (sunUv - vUv) / 24.0;
    vec2 p = vUv + delta * hash12(frag);
    float sum = 0.0, weight = 1.0;
    for (int i = 0; i < 24; i++) {
      p += delta;
      vec2 d = (p - sunUv) * vec2(uResolution.x / uResolution.y, 1.0);
      float open = texture2D(uSky, clamp(p, 0.001, 0.999)).a;
      sum += smoothstep(0.25, 0.95, open) * exp(-dot(d, d) * 9.0) * weight;
      weight *= 0.965;
    }
    float shaft = sum / 24.0;
    col += uSunDisk * shaft * uRays * 1.25 * (1.0 - col);
  }

  vec3 haze = skyColor(normalize(vec3(dir.x, 0.035, dir.z)));
  haze = mix(haze, vec3(dot(haze, vec3(0.3, 0.55, 0.15))), 0.12);
  if (uPhoto > 0.5) col = scenery(col, el, az, haze);
  else col = terrain(col, el / RELIEF, az, slope / RELIEF, haze);

  // Fog also veils the nearest ground when visibility collapses.
  col = mix(col, haze, uHaze * uHaze * 0.45);

  if (uRain > 0.0 || uSnow > 0.0) {
    vec2 p = frag / uResolution.y;
    float day = smoothstep(-8.0, 10.0, uSunAlt);
    vec3 drop = mix(vec3(0.34, 0.40, 0.52), vec3(0.80, 0.84, 0.90), day) + uFlash * 0.3;
    if (uRain > 0.0) {
      float amount = 0.12 + 0.6 * uRain;
      float r = rainLayer(p, 150.0, 1.5, 0.30, amount, 1.0) * 0.20
              + rainLayer(p, 95.0, 1.9, 0.34, amount, 2.0) * 0.26
              + rainLayer(p, 55.0, 2.4, 0.38, amount * 0.6, 3.0) * 0.32;
      col = mix(col, haze, uRain * 0.14);
      col = mix(col, drop, clamp(r * (0.55 + 0.6 * uRain), 0.0, 1.0));
    }
    if (uSnow > 0.0) {
      float amount = 0.15 + 0.7 * uSnow;
      float s = snowLayer(p, 38.0, 1.1, amount, 1.0) * 0.45
              + snowLayer(p, 22.0, 0.9, amount, 7.0) * 0.65
              + snowLayer(p, 12.0, 0.75, amount * 0.5, 23.0) * 0.8;
      col = mix(col, drop + 0.12, clamp(s, 0.0, 1.0));
    }
  }

  if (uGlass > 0.0) {
    vec2 p = frag / uResolution.y;
    float bead = droplets(p, 26.0, 0.18 + 0.4 * uGlass, 3.0) + droplets(p, 55.0, 0.2 + 0.5 * uGlass, 11.0) * 0.7;
    float day = smoothstep(-8.0, 10.0, uSunAlt);
    col = mix(col, col * 0.7 + mix(vec3(0.16, 0.2, 0.3), vec3(0.55, 0.6, 0.68), day), clamp(bead, 0.0, 1.0) * 0.6);
  }

  // Dither away banding in the dark gradients.
  col += (hash12(frag + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`,C={low:{maxDpr:1,skyScale:.4,octaves:4},high:{maxDpr:1.5,skyScale:.65,octaves:5}},ae=class{gl;handle;locations=new Map;constructor(e,t){this.gl=e,this.handle=t}set(e){let t=this.gl;for(let[n,r]of Object.entries(e)){let e=this.locations.get(n);e===void 0&&(e=t.getUniformLocation(this.handle,n),this.locations.set(n,e)),e!==null&&(typeof r==`number`?t.uniform1f(e,r):r.length===2?t.uniform2f(e,r[0],r[1]):r.length===3?t.uniform3f(e,r[0],r[1],r[2]):t.uniformMatrix3fv(e,!1,r))}}int(e,t){this.gl.uniform1i(this.gl.getUniformLocation(this.handle,e),t)}},oe=class{canvas;gl;isGl2=!1;sky;composite;noise;skyTexture;framebuffer;skySize=[0,0];quality;lost=!1;sceneTexture;photo=null;wanted=``;glass=!1;constructor(e,t,n){this.canvas=e,this.quality=t;let r={antialias:!1,alpha:!1,depth:!1,stencil:!1,powerPreference:`high-performance`},i=e.getContext(`webgl2`,r),a=i??e.getContext(`webgl`,r);if(!a)throw Error(`WebGL is not available in this browser.`);this.gl=a,this.isGl2=!!i,this.init(),e.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),this.lost=!0,n(`Graphics context lost. Waiting for the browser to restore it…`)}),e.addEventListener(`webglcontextrestored`,()=>{this.init(),this.lost=!1,this.upload(),n(``)})}setQuality(e){e!==this.quality&&(this.quality=e,this.gl.deleteProgram(this.sky.handle),this.sky=this.buildSky())}setScenery(e){if(this.wanted=e?.url??``,!e){this.photo=null;return}let t=new Image;t.onload=()=>{this.wanted===e.url&&(this.photo={image:t,top:e.top,bottom:e.bottom},this.upload())},t.onerror=()=>console.warn(`Scenery failed to load:`,e.url),t.src=e.url}upload(){if(!this.photo||this.lost)return;let e=this.gl;e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,this.sceneTexture);let t=this.photo.image,n=e.getParameter(e.MAX_TEXTURE_SIZE);if(t.width>n){let e=document.createElement(`canvas`);e.width=2**Math.floor(Math.log2(n)),e.height=e.width/4,e.getContext(`2d`).drawImage(t,0,0,e.width,e.height),t=e}e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,t),e.activeTexture(e.TEXTURE0)}init(){let e=this.gl,t=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,t),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),this.noise=this.texture(e.REPEAT);let n=new Uint8Array(262144),r=49734321;for(let e=0;e<n.length;e++)r^=r<<13,r^=r>>>17,r^=r<<5,n[e]=r>>>24;e.texImage2D(e.TEXTURE_2D,0,e.RGBA,256,256,0,e.RGBA,e.UNSIGNED_BYTE,n),this.skyTexture=this.texture(e.CLAMP_TO_EDGE),this.framebuffer=e.createFramebuffer(),this.skySize=[0,0],this.sky=this.buildSky(),this.composite=this.program(ie),this.sceneTexture=this.texture(e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4))}texture(e){let t=this.gl,n=t.createTexture();return t.bindTexture(t.TEXTURE_2D,n),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,e),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,e),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),n}buildSky(){return this.program(re,`#define OCTAVES ${C[this.quality].octaves}
`)}program(e,t=``){let n=this.gl,r=this.isGl2?`#version 300 es
#define attribute in
#define varying out
`:``,i=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`,a=this.isGl2?`#version 300 es
${i}#define varying in
#define texture2D texture
out vec4 outColor;
#define gl_FragColor outColor
`:i,o=(e,t)=>{let r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)&&!n.isContextLost())throw Error(`Shader compile failed: ${n.getShaderInfoLog(r)}`);return r},s=n.createProgram();if(n.attachShader(s,o(n.VERTEX_SHADER,r+S)),n.attachShader(s,o(n.FRAGMENT_SHADER,a+t+ne+e)),n.bindAttribLocation(s,0,`aPos`),n.linkProgram(s),!n.getProgramParameter(s,n.LINK_STATUS)&&!n.isContextLost())throw Error(`Shader link failed: ${n.getProgramInfoLog(s)}`);return new ae(n,s)}resize(){let e=Math.min(window.devicePixelRatio||1,C[this.quality].maxDpr),t=Math.max(1,Math.round(this.canvas.clientWidth*e)),n=Math.max(1,Math.round(this.canvas.clientHeight*e));(this.canvas.width!==t||this.canvas.height!==n)&&(this.canvas.width=t,this.canvas.height=n);let r=C[this.quality].skyScale,i=Math.max(1,Math.round(t*r)),a=Math.max(1,Math.round(n*r));if(i!==this.skySize[0]||a!==this.skySize[1]){let e=this.gl;this.skySize=[i,a],e.bindTexture(e.TEXTURE_2D,this.skyTexture),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,i,a,0,e.RGBA,e.UNSIGNED_BYTE,null),e.bindFramebuffer(e.FRAMEBUFFER,this.framebuffer),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,this.skyTexture,0)}}view(){let e=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight),t=Math.min(110,Math.max(55,62*e));return{hfov:t,horizon:.4,slope:Math.min(64.8,Math.max(32.4,t*.6/e)),top:72}}render(e){if(this.lost)return;let t=this.gl;this.resize();let{scene:n}=e,r=this.view(),{width:i,height:a}=this.canvas,o=(e.yaw%360+360)%360,s={uYaw:o*d,uHfov:r.hfov*d,uHorizonY:r.horizon,uElSlope:r.slope*d,uElTop:r.top*d,uSunDir:n.sunDir,uSunAlt:n.sun.alt,uOvercast:n.overcast,uStorm:n.storm,uHaze:n.haze,uMoonLight:n.moonLight,uFlash:e.flash,uFlashAz:e.flashAz*d};t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.noise),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.skySize[0],this.skySize[1]),t.useProgram(this.sky.handle),this.sky.int(`uNoise`,0),this.sky.set({...s,uSunLight:n.sunLight,uSunLightHigh:n.sunLightHigh,uCover:n.cover,uOffLow:e.cloudOffsets.low,uOffMid:e.cloudOffsets.mid,uOffHigh:e.cloudOffsets.high,uWindDir:e.windDir}),t.drawArrays(t.TRIANGLES,0,3);let c=(e,t)=>{let n=((e-o)%360+540)%360-180,s=r.slope,c=r.top-r.slope,l=t<0||Math.abs(c)<.001?t/s:(-s+Math.sqrt(Math.max(0,s*s+4*c*t)))/(2*c);return[(.5+n/r.hfov)*i,(r.horizon+l*(1-r.horizon))*a]},[l,u,f]=[n.moon.az*d,n.moon.alt*d,n.sunDir],p=[Math.cos(l),0,-Math.sin(l)],m=[-Math.sin(u)*Math.sin(l),Math.cos(u),-Math.sin(u)*Math.cos(l)],h=f[0]*p[0]+f[2]*p[2],g=f[0]*m[0]+f[1]*m[1]+f[2]*m[2],_=Math.hypot(h,g)||1;t.bindFramebuffer(t.FRAMEBUFFER,null),t.viewport(0,0,i,a),t.useProgram(this.composite.handle),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,this.skyTexture),t.activeTexture(t.TEXTURE0),this.composite.int(`uNoise`,0),this.composite.int(`uSky`,1),this.composite.int(`uScene`,2),t.activeTexture(t.TEXTURE2),t.bindTexture(t.TEXTURE_2D,this.sceneTexture),t.activeTexture(t.TEXTURE0);let v=c(n.sun.az,n.sun.alt),y=Math.abs(v[0]/i-.5);this.composite.set({...s,uResolution:[i,a],uTime:e.time%3600,uYawFree:e.yaw*d,uToEquatorial:n.toEquatorial,uStarVis:n.starVis,uSunPos:v,uSunDisk:[1,.35+.63*Math.sqrt(n.sunLight[1]),.15+.77*Math.sqrt(n.sunLight[2])],uSunVis:Math.min(1,Math.max(0,(n.sun.alt+1.2)/1.7))*(1-n.overcast*.9),uMoonPos:c(n.moon.az,n.moon.alt),uMoonLimb:[h/_,g/_],uMoonPhase:n.moon.phaseAngle*d,uMoonVis:+(n.moon.alt>-1)*(1-n.overcast*.85),uDiscRadius:Math.max(7,Math.min(i,a)*.017),uRays:n.rays*Math.max(0,1-Math.max(0,y-.5)*2),uRain:n.rain,uSnow:n.snow,uPhoto:+!!this.photo,uSceneTop:(this.photo?.top??1)*d,uSceneBottom:(this.photo?.bottom??0)*d,uGlass:this.glass?n.rain:0,uSlant:Math.max(-.7,Math.min(.7,(e.windDir[0]*Math.cos(o*d)-e.windDir[1]*Math.sin(o*d))*e.windSpeed/55))}),t.drawArrays(t.TRIANGLES,0,3)}},se=[10129,-1672,-14,9599,-5270,-6,21392,1918,0,21990,-6083,0,27923,3878,0,7917,4600,1,7863,-820,2,11483,522,4,2443,-5724,4,8879,741,4,21096,-6037,6,29770,887,8,18665,-6310,8,6898,1651,9,20130,-1116,10,24735,-2643,11,11633,2803,12,34441,-2962,12,19193,-5969,12,31036,4528,12,21990,-6084,14,15209,1197,14,10466,-2897,15,11365,3189,16,18779,-5711,16,26340,-3710,16,8128,635,16,8157,2861,16,13830,-6972,17,8405,-120,17,33206,-4696,17,8519,-194,17,12238,-4734,18,19351,5596,18,5108,4986,18,27604,-3438,18,16593,6175,18,10710,-2639,18,20689,4931,18,12563,-5951,19,26433,-4300,19,8988,4495,19,25217,-6903,19,9943,1640,19,13118,-5471,19,30641,-5674,19,3795,8926,20,9567,-1796,20,14190,-866,20,3179,2346,20,15499,1984,20,1090,-1799,20,28382,-2630,20,21167,-3637,21,210,2909,21,1743,3562,21,8694,-967,21,22268,7416,21,34067,-4688,21,26373,1256,21,4704,4096,21,3097,4233,21,17726,1457,21,1418,6072,22,19038,-4896,22,12090,-4e3,22,13927,-5928,22,23367,2671,22,13700,-4343,22,20098,5493,22,30556,4026,22,1013,5654,22,26915,5149,22,8300,-30,22,229,5915,23,20497,-5347,23,24008,-2262,23,25254,-3429,23,22048,-4739,23,21888,-4216,23,16546,5638,23,22125,2707,24,32605,988,24,26562,-3903,24,657,-4231,24,17846,5369,24,25759,-1572,24,34594,2808,24,11102,-2930,24,31964,6259,24,14053,-5501,25,31155,3397,25,34619,1521,25,4557,409,25,24929,-1057,25,20888,-4729,26,16853,2052,26,24136,-1981,26,8318,-1782,26,18209,-5072,26,18395,-1754,26,28565,-2988,26,22925,-938,26,23607,643,26,2866,2081,26,8491,-3407,26,8993,3721,26,18860,-2340,26,2145,6024,27,20867,1840,27,22463,-4313,27,7425,3317,27,16169,-4942,27,18930,-6914,27,26269,-3730,27,10929,-3710,27,27525,-2983,27,29656,1061,27,24359,-369,27,24600,6151,27,16074,-6439,27,19042,-145,27,8386,-591,28,20015,-3671,28,22272,-1604,28,26587,457,28,7696,-509,28,24756,2149,28,25866,1439,28,18379,-5875,28,26261,5230,28,23379,-4117,28,8206,-2076,28,25032,3160,28,644,-7725,28,24897,-2822,28,27699,-2542,28,331,1518,28,12189,-2430,28,23879,-6343,28,5853,3188,28,26132,-5553,28,26296,-4988,28,5687,2411,28,19554,1096,28,32676,-1613,28,2969,-6157,29,29624,4513,29,9574,2251,29,22973,-6868,29,33463,-6026,29,4457,-4030,29,28744,-2102,29,11179,829,29,19401,3832,29,23971,-2611,29,5946,4001,29,24530,-2559,29,32289,-557,29,4620,5351,29,14678,-6507,29,34075,3022,29,10248,-5061,29,18747,-1652,29,33145,-32,30,5951,-1351,30,8441,2114,30,14646,2377,30,27145,-3042,30,19973,-2317,30,26690,-4013,30,28635,1386,30,3239,3499,30,16742,4450,30,23018,7183,30,25297,-3805,30,32848,-3736,30,5573,4779,30,9508,-3006,30,10576,-2383,30,18253,-2262,30,7549,4382,30,19157,-6811,30,21802,3831,30,29268,2796,30,30525,-1478,30,10098,2513,31,15558,4150,31,28814,6766,31,27441,-3676,31,13385,595,31,16241,-1619,31,17395,-6302,31,30939,-4729,31,8774,-3577,31,13480,4804,31,25466,-5599,31,25876,2484,31,22479,-4210,31,14026,3439,31,14281,-5703,32,25876,3681,32,9944,-4320,32,14321,5168,32,25720,6571,32,28141,-2699,32,7663,4123,32,22063,-6498,32,7246,696,32,7637,-2237,32,25442,938,32,26746,-3704,32,31823,3023,32,35484,7763,32,23034,-4065,32,24458,-469,32,27533,-290,32,32217,7056,32,10205,-6194,32,30283,-82,32,11231,-4330,32,21159,-2668,32,22602,-2528,32,28474,3269,32,5681,-7424,33,983,3086,33,26050,-2500,33,34366,-1582,33,7823,-1621,33,15343,-7004,33,23123,5897,33,6850,-5504,33,15801,-6169,33,9372,2251,33,26135,-5638,33,1652,-4672,33,4629,3884,33,18386,5703,33,25804,-4324,33,26976,-977,33,28674,-2767,33,6361,-6247,33,16856,1543,33,11732,-2486,33,2860,6367,34,8112,-240,34,10132,1290,34,12757,6072,34,29137,311,34,23067,-4469,34,13169,642,34,20367,-60,34,8378,993,34,15427,-6133,34,19390,340,34,33271,5820,34,6717,1587,34,2209,-4332,34,6017,1249,34,20738,-4169,34,22807,-5210,34,31132,6184,34,34037,1083,34,2827,2958,34,24003,-3840,34,26661,2772,34,31124,-6620,34,13774,-5897,34,15417,2342,34,28656,-488,34,15427,4291,34,1228,5782,35,1715,-1018,35,11919,-5298,35,22888,3331,35,4083,324,35,20740,-4247,35,15183,1676,35,25072,3892,35,2602,-1594,35,10543,-2793,35,16962,3309,35,22549,4039,35,27674,-4597,35,34214,-5132,35,10246,-3251,35,11003,2198,35,34242,6620,35,29969,1949,35,34250,2460,35,5581,-976,35,14529,989,35,14922,-5457,35,28252,3336,35,28443,-2111,35,33255,620,35,6715,1918,35,12413,919,35,17325,-3186,35,23740,-343,35,26440,-1540,35,6447,-3380,36,8674,-1482,36,21485,-4606,36,27526,7273,36,30218,-6618,36,486,-882,36,3413,-5151,36,16984,-1478,36,25308,-3802,36,11611,2440,36,13591,4716,36,21796,3037,36,23045,-3626,36,10952,1654,36,30451,-1254,36,2450,4863,36,7940,-684,36,8612,-2245,36,17767,176,36,18534,-6040,36,2101,-818,36,10320,3396,36,13007,-5292,36,14268,-4047,36,23426,-2814,36,26277,-6068,36,4250,2726,36,5120,903,36,15265,-1235,36,19557,-7155,36,26643,-6472,36,2287,1535,36,5729,2405,36,11631,-3797,36,25365,-4236,36,34548,4233,36,17640,-6673,36,30939,1460,36,6495,1563,36,14288,6306,36,23655,1542,36,27166,-5009,36,33721,-2,36,23196,2911,37,23466,-2978,37,21110,6438,37,31370,-5845,37,7280,561,37,13090,-3319,37,29685,1853,37,34736,-2117,37,924,5390,37,2899,-5161,37,7562,4108,37,14631,-6251,37,17651,4778,37,32502,-1666,37,4988,-2176,37,26944,2925,37,34929,328,37],ce={0:`Sirius`,1:`Canopus`,2:`Arcturus`,3:`Rigil Kentaurus`,4:`Vega`,5:`Capella`,6:`Rigel`,7:`Procyon`,8:`Achernar`,9:`Betelgeuse`,10:`Hadar`,11:`Altair`,12:`Acrux`,13:`Aldebaran`,14:`Spica`,15:`Antares`,16:`Pollux`,17:`Fomalhaut`,18:`Mimosa`,19:`Deneb`,20:`Toliman`,21:`Regulus`,22:`Adhara`,23:`Castor`,24:`Gacrux`,25:`Shaula`,26:`Bellatrix`,27:`Elnath`,28:`Miaplacidus`,29:`Alnilam`,46:`Polaris`},le=Array.from({length:se.length/3},(e,t)=>({ra:se[t*3]/100,dec:se[t*3+1]/100,mag:se[t*3+2]/10,name:ce[t]})),ue=(e,t)=>`${Math.round(t===`F`?e*1.8+32:e)||0}°${t}`,de=[`N`,`NNE`,`NE`,`ENE`,`E`,`ESE`,`SE`,`SSE`,`S`,`SSW`,`SW`,`WSW`,`W`,`WNW`,`NW`,`NNW`],et=e=>de[Math.round((e%360+360)%360/22.5)%16];function w(e,t){try{return new Intl.DateTimeFormat(void 0,{...t,timeZone:e})}catch{return new Intl.DateTimeFormat(void 0,{...t,timeZone:`UTC`})}}function T(e){let t=document.getElementById(e);if(!t)throw Error(`Missing element #${e}`);return t}var tt=66,nt=6e4,E=`#ffd166`,rt=`#dfe7ff`,D=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],it=e=>{let t=Math.hypot(...e)||1;return[e[0]/t,e[1]/t,e[2]/t]},at=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],O=e=>{let t=Math.sin(e*127.1)*43758.5453;return t-Math.floor(t)},t=class{fov;onFov;onEnded;active=!1;video=T(`camera`);canvas=T(`ar`);reset=T(`align-reset`);ctx=this.canvas.getContext(`2d`);stream=null;attempt=0;pose=null;yaw=0;pitch=0;path={key:``,points:[],events:[]};clock=0;constructor(e,t,n){this.fov=e,this.onFov=t,this.onEnded=n,this.initGestures(),this.reset.addEventListener(`click`,()=>{this.yaw=this.pitch=0,this.fov=null,this.onFov(null),this.reset.hidden=!0})}async open(){let e=++this.attempt,t=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:`environment`},width:{ideal:1920},height:{ideal:1080}},audio:!1});return e===this.attempt?(this.stream=t,t.getVideoTracks()[0]?.addEventListener(`ended`,()=>this.stream===t&&this.onEnded()),this.video.srcObject=t,this.video.hidden=this.canvas.hidden=!1,this.pose=null,this.active=!0,await this.video.play().catch(()=>void 0),!0):(t.getTracks().forEach(e=>e.stop()),!1)}close(){this.attempt++,this.stream?.getTracks().forEach(e=>e.stop()),this.stream=null,this.video.srcObject=null,this.video.hidden=this.canvas.hidden=!0,this.active=!1}focal(){let e=this.canvas.clientWidth,t=this.canvas.clientHeight,n=this.video.videoWidth||e,r=this.video.videoHeight||t;return Math.max(n,r)*Math.max(e/n,t/r)/2/Math.tan((this.fov??tt)*d/2)}initGestures(){let e=this.canvas,t=new Map,n=()=>{let[e,n]=[...t.values()];return e&&n?Math.hypot(e[0]-n[0],e[1]-n[1]):0};e.addEventListener(`pointerdown`,n=>{t.set(n.pointerId,[n.clientX,n.clientY]),e.setPointerCapture(n.pointerId)}),e.addEventListener(`pointermove`,e=>{let r=t.get(e.pointerId);if(!r)return;let i=n();if(t.set(e.pointerId,[e.clientX,e.clientY]),t.size===1){let t=this.focal(),n=Math.max(.2,Math.hypot(this.pose?.forward[0]??1,this.pose?.forward[2]??0));this.yaw-=(e.clientX-r[0])/t/n*f,this.pitch=m(this.pitch+(e.clientY-r[1])/t*f,-30,30)}else if(t.size===2&&i>0){let e=Math.tan((this.fov??tt)*d/2)*(i/Math.max(1,n()));this.fov=m(2*Math.atan(e)*f,35,110)}this.reset.hidden=!1});let r=e=>{t.size===2&&this.onFov(this.fov),t.delete(e.pointerId)};e.addEventListener(`pointerup`,r),e.addEventListener(`pointercancel`,r)}aim(e,t){let n=1-Math.exp(-t*12),r=(e,t)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n],i=this.pose;if(!i||D(i.forward,e.forward)<0||D(i.up,e.up)<0)this.pose=e;else{let t=it(r(i.forward,e.forward)),n=it(at(r(i.up,e.up),t));this.pose={forward:t,right:n,up:at(t,n)}}let a=e=>{let t=Math.cos(this.yaw*d),n=Math.sin(this.yaw*d);return[e[0]*t+e[2]*n,e[1],e[2]*t-e[0]*n]},o=a(this.pose.right),s=a(this.pose.up),c=a(this.pose.forward),l=Math.cos(this.pitch*d),u=Math.sin(this.pitch*d),f=(e,t,n,r)=>[e[0]*n+t[0]*r,e[1]*n+t[1]*r,e[2]*n+t[2]*r];return{right:o,up:f(s,c,l,-u),forward:f(c,s,l,u)}}sunPath(e,t,n){let r=w(n,{hour:`2-digit`,minute:`2-digit`,hourCycle:`h23`}).formatToParts(e),i=e=>Number(r.find(t=>t.type===e)?.value??0),a=Math.floor(e/nt)*nt-(i(`hour`)*60+i(`minute`))*nt,o=`${a},${t.lat},${t.lon},${n}`;if(o===this.path.key)return this.path;let s=w(n,{hour:`2-digit`,minute:`2-digit`}),c=[],l=[];for(let e=0;e<=1440;e+=10){let n=a+e*nt,r=b(n,t.lat,t.lon),i=c[c.length-1];if(i&&i.alt<-.833!=r.alt<-.833){let e=n-10*nt*((r.alt- -.833)/(r.alt-i.alt));l.push({dir:y(b(e,t.lat,t.lon)),label:`${r.alt>i.alt?`Sunrise`:`Sunset`} ${s.format(e)}`})}c.push({dir:y(r),alt:r.alt,hour:e%60==0&&e<1440?s.format(n):``})}return this.path={key:o,points:c,events:l}}render(e){let{canvas:t,ctx:n}=this,{scene:r}=e,i=t.clientWidth,a=t.clientHeight,o=Math.min(2,window.devicePixelRatio||1);if((t.width!==Math.round(i*o)||t.height!==Math.round(a*o))&&(t.width=Math.round(i*o),t.height=Math.round(a*o)),n.setTransform(o,0,0,o,0,0),n.clearRect(0,0,i,a),this.clock+=e.dt,!e.pose)return;let s=this.aim(e.pose,e.dt),c=this.focal(),l=e=>{let t=D(e,s.forward);return t<.05?null:[i/2+D(e,s.right)/t*c,a/2-D(e,s.up)/t*c]},u=(e,t=0)=>!!e&&e[0]>-t&&e[0]<i+t&&e[1]>-t&&e[1]<a+t;n.lineCap=n.lineJoin=`round`,n.textAlign=`center`,n.textBaseline=`middle`;let f=(e,t,r,i=`#fff`,a=12)=>{n.font=`600 ${a}px system-ui, sans-serif`,n.lineWidth=3,n.strokeStyle=`rgba(8, 12, 26, 0.65)`,n.strokeText(e,t,r),n.fillStyle=i,n.fillText(e,t,r)},p=m(-r.sun.alt/10,0,1);!e.live&&p>0&&(n.fillStyle=`rgba(4, 7, 18, ${.6*p})`,n.fillRect(0,0,i,a));let h=Math.atan2(s.right[1],s.up[1]);this.weather(r,i,a,h,e,s),n.strokeStyle=`rgba(255, 255, 255, 0.45)`,n.lineWidth=1,this.line(Array.from({length:121},(e,t)=>l(y({az:t*3,alt:0}))),i);for(let e=0;e<360;e+=45){let t=l(y({az:e,alt:0}));u(t,20)&&f(et(e),t[0],t[1]+14,e%90?`rgba(255,255,255,0.75)`:`#fff`,e%90?11:15)}if(e.windSpeed>=1){let t=l(y({az:e.windFrom,alt:0}));u(t,60)&&f(`Wind from here, ${Math.round(e.windSpeed)} km/h`,t[0],t[1]+34,`#a8e6ff`)}if(r.starVis>.02){let t=g(e.time,e.location.lon);for(let i of le){let a=v(i,e.location.lat,t);if(a.alt<0)continue;let o=l(y(a));u(o)&&(n.globalAlpha=r.starVis*(1-.6*r.overcast),n.fillStyle=`#eaf1ff`,n.beginPath(),n.arc(o[0],o[1],Math.max(.8,3.4-i.mag*.7),0,7),n.fill(),i.name&&f(i.name,o[0],o[1]-12,`#cddcff`,11),n.globalAlpha=1)}}let _=this.sunPath(e.time,e.location,e.timezone);n.strokeStyle=E,n.lineWidth=2,n.globalAlpha=.8,this.line(_.points.map(e=>e.alt>-1?l(e.dir):null),i),n.globalAlpha=1;for(let{dir:e,alt:t,hour:r}of _.points){let i=r&&t>0?l(e):null;u(i,20)&&(n.fillStyle=E,n.beginPath(),n.arc(i[0],i[1],3,0,7),n.fill(),f(r,i[0],i[1]-14,E,11))}for(let{dir:e,label:t}of _.events){let n=l(e);u(n,40)&&f(t,n[0],n[1]-18,E,13)}let x=Math.max(13,c*Math.tan(.27*d)*2);if(!e.live){let t=b(Date.now(),e.location.lat,e.location.lon),r=t.alt>-1?l(y(t)):null;u(r,x)&&(n.strokeStyle=`#fff`,n.lineWidth=2,n.setLineDash([4,5]),n.beginPath(),n.arc(r[0],r[1],x,0,7),n.stroke(),n.setLineDash([]),f(`Now`,r[0],r[1]+x+14,`#fff`,13))}if(r.sun.alt>-1){let e=l(r.sunDir);if(u(e,x)){let t=n.createRadialGradient(e[0],e[1],x*.4,e[0],e[1],x*3.5);t.addColorStop(0,`rgba(255, 214, 110, 0.75)`),t.addColorStop(1,`rgba(255, 214, 110, 0)`),n.fillStyle=t,n.fillRect(e[0]-x*4,e[1]-x*4,x*8,x*8),n.strokeStyle=`#fff3cf`,n.lineWidth=2.5,n.beginPath(),n.arc(e[0],e[1],x,0,7),n.stroke(),f(`Sun`,e[0],e[1]+x+14,E,13)}else this.pointer(`Sun`,r.sunDir,s,i,a,E,f)}if(r.moon.alt>-1){let e=l(r.moonDir);u(e,x)?(this.moon(e,x,r,s),f(`Moon ${Math.round(r.moon.illumination*100)}%`,e[0],e[1]+x+14,rt,13)):this.pointer(`Moon`,r.moonDir,s,i,a,rt,f)}}line(e,t){let{ctx:n}=this;n.beginPath();let r=null;for(let i of e)i&&r&&Math.hypot(i[0]-r[0],i[1]-r[1])<t*4?n.lineTo(i[0],i[1]):i&&n.moveTo(i[0],i[1]),r=i;n.stroke()}pointer(e,t,n,r,i,a,o){let s=Math.atan2(-D(t,n.up),D(t,n.right)),c=r/2+Math.cos(s)*(r/2-44),l=i*.45+Math.sin(s)*i*.24,{ctx:u}=this;u.save(),u.translate(c,l),u.rotate(s),u.beginPath(),u.moveTo(-20,0),u.lineTo(18,0),u.moveTo(8,-9),u.lineTo(18,0),u.lineTo(8,9),u.strokeStyle=`rgba(8, 12, 26, 0.65)`,u.lineWidth=7,u.stroke(),u.strokeStyle=a,u.lineWidth=3.5,u.stroke(),u.restore(),o(e,c-Math.cos(s)*8,l+16+Math.abs(Math.sin(s))*16,a)}moon(e,t,n,r){let{ctx:i}=this,a=D(n.sunDir,n.moonDir),o=n.sunDir.map((e,t)=>e-a*n.moonDir[t]);i.save(),i.translate(e[0],e[1]),i.rotate(Math.atan2(-D(o,r.up),D(o,r.right))),i.fillStyle=`rgba(40, 48, 72, 0.8)`,i.beginPath(),i.arc(0,0,t,0,7),i.fill();let s=1-2*n.moon.illumination;i.fillStyle=rt,i.beginPath(),i.arc(0,0,t,-Math.PI/2,Math.PI/2),i.ellipse(0,0,Math.abs(s)*t,t,0,Math.PI/2,-Math.PI/2,s>0),i.fill(),i.strokeStyle=`rgba(255, 255, 255, 0.8)`,i.lineWidth=1.5,i.beginPath(),i.arc(0,0,t,0,7),i.stroke(),i.restore()}weather(e,t,n,r,i,a){let{ctx:o}=this;if(e.haze>.3&&(o.fillStyle=`rgba(196, 202, 210, ${.75*m((e.haze-.3)/.7,0,1)})`,o.fillRect(0,0,t,n)),e.rain<=0&&e.snow<=0)return;let s=Math.hypot(t,n),c=m(D(y({az:i.windFrom+180,alt:0}),a.right)*i.windSpeed/55,-.7,.7);o.save(),o.translate(t/2,n/2),o.rotate(r),o.transform(1,0,c,1,0,0);let l=(e,t)=>[(O(e)-.5)*s*1.7,((O(e+.5)+this.clock*t)%1-.5)*s*1.1];if(e.rain>0)for(let[t,n,r,i]of[[0,16,1,.35],[1,28,1.6,.5]]){o.strokeStyle=`rgba(214, 226, 244, ${i})`,o.lineWidth=r,o.beginPath();for(let r=0;r<40+170*e.rain;r++){let[e,i]=l(r+t*1e3,.9+.5*t+.3*O(r+.2));o.moveTo(e,i),o.lineTo(e,i+n)}o.stroke()}if(e.snow>0){o.fillStyle=`rgba(255, 255, 255, 0.85)`,o.beginPath();for(let t=0;t<60+200*e.snow;t++){let[e,n]=l(t,.08+.1*O(t+.2)),r=Math.sin(this.clock*1.3+t)*9,i=1.2+2.6*O(t+.7);o.moveTo(e+r+i,n),o.arc(e+r,n,i,0,7)}o.fill()}o.restore()}},k=Math.PI/180;function st({up:e,forward:t}){let n=t[0]+e[0],r=t[2]+e[2];return Math.hypot(n,r)<.2?null:(Math.atan2(n,r)/k+360)%360}var n=()=>`DeviceOrientationEvent`in window&&matchMedia(`(pointer: coarse)`).matches,r=class{active=!1;heading=null;pose=null;offset=null;listener=e=>{if(e.alpha===null||e.beta===null||e.gamma===null)return;let t=e.alpha;if(typeof e.webkitCompassHeading==`number`){if(this.offset===null||Math.abs(e.beta)<65){let n=360-e.webkitCompassHeading-t,r=((n-(this.offset??n))%360+540)%360-180;this.offset=(this.offset??n)+r*.1}t+=this.offset}else if(!e.absolute)return;this.pose=function(e,t,n,r){let[i,a]=[Math.cos(e*k),Math.sin(e*k)],[o,s]=[Math.cos(t*k),Math.sin(t*k)],[c,l]=[Math.cos(n*k),Math.sin(n*k)],[u,d]=[Math.cos(r*k),Math.sin(r*k)],f=[i*c-a*s*l,-o*l,a*c+i*s*l],p=[-a*o,s,i*o],m=(e,t)=>[f[0]*e+p[0]*t,f[1]*e+p[1]*t,f[2]*e+p[2]*t];return{right:m(u,-d),up:m(d,u),forward:[-(i*l+a*s*c),-o*c,-(a*l-i*s*c)]}}(t,e.beta,e.gamma,screen.orientation?.angle??0),this.heading=st(this.pose)??this.heading};async start(){let e=window.DeviceOrientationEvent,t=e.requestPermission?await e.requestPermission():`granted`;return t===`granted`?(this.active||(this.active=!0,window.addEventListener(`deviceorientationabsolute`,this.listener),window.addEventListener(`deviceorientation`,this.listener)),`on`):t===`denied`?`refused`:`ask-on-tap`}stop(){this.active=!1,this.heading=this.pose=this.offset=null,window.removeEventListener(`deviceorientationabsolute`,this.listener),window.removeEventListener(`deviceorientation`,this.listener)}},ut=45,dt=1.5,en=15e3,tn=class{hfov;yaw=180;velocity=0;dragging=!1;keys=new Set;ticks=[];heading=T(`heading`);target=null;autoPan=!1;manualAt=-15e3;onManual=()=>{};constructor(e,t){this.hfov=t;let n=T(`compass`);for(let e=0;e<360;e+=15){let t=document.createElement(`span`);e%45==0&&(t.textContent=et(e)),e%90!=0&&(t.className=`minor`),n.append(t),this.ticks.push({az:e,el:t})}let r=0,i=0,a=0;e.addEventListener(`pointerdown`,t=>{this.dragging=!0,this.velocity=0,a=0,r=t.clientX,i=t.timeStamp,e.setPointerCapture(t.pointerId),e.focus({preventScroll:!0})}),e.addEventListener(`pointermove`,t=>{if(!this.dragging)return;let n=-((t.clientX-r)/e.clientWidth)*this.hfov(),o=Math.max(8,t.timeStamp-i)/1e3;a+=Math.abs(t.clientX-r),this.manualAt=performance.now(),a>12&&this.onManual(),this.yaw+=n,this.velocity=n/o,r=t.clientX,i=t.timeStamp});let o=e=>{this.dragging=!1,e.timeStamp-i>80&&(this.velocity=0)};e.addEventListener(`pointerup`,o),e.addEventListener(`pointercancel`,o),window.addEventListener(`keydown`,e=>{e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||(e.key===`ArrowLeft`||e.key===`ArrowRight`)&&(e.preventDefault(),this.onManual(),this.manualAt=performance.now(),this.keys.add(e.key))}),window.addEventListener(`keyup`,e=>this.keys.delete(e.key)),window.addEventListener(`blur`,()=>this.keys.clear())}update(e){let t=+!!this.keys.has(`ArrowRight`)-!!this.keys.has(`ArrowLeft`);if(t&&(this.velocity=t*ut),this.target!==null){let t=((this.target-this.yaw)%360+540)%360-180;this.yaw+=t*(1-Math.exp(-e*8)),this.velocity=0}else this.dragging||(this.yaw+=this.velocity*e,this.velocity*=Math.exp(-e*4),this.autoPan&&performance.now()-this.manualAt>en&&(this.yaw+=dt*e));let n=(this.yaw%360+360)%360,r=`${et(n)} ${Math.round(n)%360}°`;this.heading.textContent!==r&&(this.heading.textContent=r);let i=this.hfov();for(let{az:e,el:t}of this.ticks){let r=((e-n)%360+540)%360-180,a=Math.abs(r)<i/2;t.hidden=!a,a&&(t.style.left=`${(.5+r/i)*100}%`)}}},nn=[`temperature_2m`,`apparent_temperature`,`relative_humidity_2m`,`precipitation`,`rain`,`snowfall`,`weather_code`,`cloud_cover`,`cloud_cover_low`,`cloud_cover_mid`,`cloud_cover_high`,`visibility`,`wind_speed_10m`,`wind_direction_10m`,`surface_pressure`,`is_day`],rn=`https://api.open-meteo.com/v1/forecast`,an=1e4,on={temperature_2m:10,apparent_temperature:10,relative_humidity_2m:60,precipitation:0,rain:0,snowfall:0,weather_code:0,cloud_cover:0,cloud_cover_low:0,cloud_cover_mid:0,cloud_cover_high:0,visibility:3e4,wind_speed_10m:5,wind_direction_10m:270,surface_pressure:1013,is_day:1},sn=(e,t)=>typeof e==`number`&&Number.isFinite(e)?e:t;function cn(e){let t={...on};for(let n of nn)t[n]=sn(e(n),on[n]);return t}function ln(e,t=Date.now()){let n=e.hourly,r=n?.time;if(!n||!Array.isArray(r)||r.length<2)throw Error(`Unexpected forecast response`);let i=r.map((e,t)=>cn(e=>n[e]?.[t])),a=e.current;return{times:r.map(e=>Number(e)*1e3),hours:i,current:a?{...cn(e=>a[e]),time:sn(a.time,t/1e3)*1e3}:null,timezone:e.timezone??`UTC`,fetchedAt:t}}async function un(e,t){let n=AbortSignal.timeout(an),r=await fetch(e,{signal:t?AbortSignal.any([t,n]):n});if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()}async function dn(e){let t=nn.join(`,`);return ln(await un(`${rn}?${new URLSearchParams({latitude:e.lat.toFixed(4),longitude:e.lon.toFixed(4),current:t,hourly:t,forecast_days:`7`,timeformat:`unixtime`,timezone:`auto`})}`))}async function er(e,t){return((await un(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({name:e,count:`6`,language:`en`,format:`json`})}`,t)).results??[]).map(e=>({name:e.name,lat:e.latitude,lon:e.longitude,detail:[e.admin1,e.country].filter(Boolean).join(`, `)}))}var tr={0:`Clear`,1:`Mainly clear`,2:`Partly cloudy`,3:`Overcast`,45:`Fog`,48:`Rime fog`,51:`Light drizzle`,53:`Drizzle`,55:`Heavy drizzle`,56:`Freezing drizzle`,57:`Freezing drizzle`,61:`Light rain`,63:`Rain`,65:`Heavy rain`,66:`Freezing rain`,67:`Freezing rain`,71:`Light snow`,73:`Snow`,75:`Heavy snow`,77:`Snow grains`,80:`Light showers`,81:`Showers`,82:`Violent showers`,85:`Snow showers`,86:`Heavy snow showers`,95:`Thunderstorm`,96:`Thunderstorm, hail`,99:`Severe thunderstorm, hail`},nr=e=>e===95||e===96||e===99,A=(e,t)=>({id:e,name:t,photo:{file:`${e}.webp`,top:45,bottom:-45}}),j=[A(`alps`,`Alpine valley`),A(`forest`,`Forest edge`),A(`lake`,`Lake pier`),A(`beach`,`Beach`),A(`city`,`City rooftops`),A(`snow`,`Snowy hillside`),{id:`hills`,name:`Drawn hills`}],M=(e,t,n)=>.5+.5*Math.sin(e/t*Math.PI*2+n),rr=e=>Math.round(Math.max(0,Math.min(1,e))*100);function ir(e,t=Date.now()){let n=Math.floor(t/36e5)*36e5-432e5,r=[],i=[],a=22-Math.abs(e.lat)*.3;for(let t=0;t<168;t++){let o=n+t*36e5,s=Math.max(0,M(t,61,4.2)-.55)/.45,c=rr(M(t,37,1)*.45+s*.7-.08),l=rr(M(t,29,3)*.5+s*.6-.1),u=rr(M(t,23,5)*.7),d=s>.45?Number(((s-.45)*6).toFixed(1)):0,f=a+4*Math.sin((o/36e5+e.lon/15)%24/24*Math.PI*2-2.3)-s*3;r.push(o),i.push({temperature_2m:f,apparent_temperature:f-1.5,relative_humidity_2m:Math.round(55+s*40),precipitation:d,rain:d,snowfall:0,weather_code:s>.9?95:d>0?61:c>70?3:c+l+u>80?2:0,cloud_cover:Math.max(c,l,u),cloud_cover_low:c,cloud_cover_mid:l,cloud_cover_high:u,visibility:Math.round(4e4-s*3e4),wind_speed_10m:6+M(t,31,2)*14+s*20,wind_direction_10m:(230+60*Math.sin(t/19)+360)%360,surface_pressure:1018-s*18,is_day:+(b(o,e.lat,e.lon).alt>0)})}let o=Math.round(e.lon/15);return{times:r,hours:i,current:null,timezone:o===0?`UTC`:`Etc/GMT${o>0?`-`:`+`}${Math.abs(o)}`,fetchedAt:t}}var ar=864e5,or=`weather-window:wx:`,sr=new Map,cr=e=>`${e.lat.toFixed(3)},${e.lon.toFixed(3)}`;function lr(e,t){sr.set(e,t);try{for(let e of Object.keys(localStorage)){if(!e.startsWith(or))continue;let t=JSON.parse(localStorage.getItem(e)??`{}`);Date.now()-(t.fetchedAt??0)>ar&&localStorage.removeItem(e)}localStorage.setItem(or+e,JSON.stringify(t))}catch{}}async function ur(e){let t=cr(e),n=function(e){let t=sr.get(e);if(t)return t;try{let t=localStorage.getItem(or+e);if(!t)return;let n=JSON.parse(t);return!Array.isArray(n.times)||!Array.isArray(n.hours)?void 0:(sr.set(e,n),n)}catch{}}(t);if(n&&Date.now()-n.fetchedAt<9e5)return{forecast:n,source:`cache`};try{let n=await dn(e);return lr(t,n),{forecast:n,source:`live`}}catch(t){return console.warn(`Forecast request failed:`,t),n&&Date.now()-n.fetchedAt<ar?{forecast:n,source:`stale`}:{forecast:ir(e),source:`demo`}}}var dr=(e,t,n)=>e+(t-e)*n,ei=(e,t,n)=>((e+(((t-e)%360+540)%360-180)*n)%360+360)%360;function ti(e,t){let{times:n,hours:r}=e,i=n.length-1,a=0;for(;a<i-1&&n[a+1]<=t;)a++;let o=n[a+1]-n[a],s=Math.min(1,Math.max(0,(t-n[a])/o)),c=r[a],l=r[a+1];return{...function(e,t,n){let r={...e};for(let i of nn)r[i]=dr(e[i],t[i],n);return r.wind_direction_10m=ei(e.wind_direction_10m,t.wind_direction_10m,n),r.weather_code=n<.5?e.weather_code:t.weather_code,r.is_day=n<.5?e.is_day:t.is_day,r}(c,l,s),thunder:dr(+!!nr(c.weather_code),+!!nr(l.weather_code),s),time:t}}var ni=36e5,N=24*ni,ri=6e4,P=function(){let e=l();return{location:s(new URLSearchParams(location.search))??(o(e.location)?e.location:c()??lt[0]),unit:e.unit===`F`?`F`:`C`,volume:typeof e.volume==`number`?Math.min(1,Math.max(0,e.volume)):.6,sound:e.sound===!0,quality:e.quality===`low`?`low`:`high`,compass:e.compass!==!1,scenery:typeof e.scenery==`string`?e.scenery:`alps`,frame:i.includes(e.frame)?e.frame:`none`,autoPan:e.autoPan===!0,cycle:e.cycle===!0,cameraFov:typeof e.cameraFov==`number`?Math.min(110,Math.max(35,e.cameraFov)):null}}(),F=T(`sky`),I=new e(P.volume),L=null,R=`live`,ii=0,ai=0,z=!0,B=Date.now(),V=!1,oi=1,H=null,U=0,si=Date.now(),ci=T(`status`);function W(e){ci.textContent=e,ci.hidden=!e}function G(e){W(e),window.setTimeout(()=>ci.textContent===e&&W(``),6e3)}var K;try{K=new oe(F,P.quality,W)}catch(e){throw W(`Cannot start the sky: ${e.message}`),e}var q=new tn(F,()=>K.view().hfov),li=function(){let e=(e,t)=>{let n=T(e);n.textContent!==t&&(n.textContent=t)};return{show(t,n,r){e(`place`,n.name),e(`temp`,ue(t.temperature_2m,r)),e(`condition`,(e=>tr[Math.round(e)]??`Unknown`)(t.weather_code)),e(`feels`,`Feels ${ue(t.apparent_temperature,r)} · ${Math.round(t.relative_humidity_2m)}% RH · ${Math.round(t.surface_pressure)} hPa`),e(`wind`,`${Math.round(t.wind_speed_10m)} km/h ${et(t.wind_direction_10m)}`),T(`wind-arrow`).style.transform=`rotate(${Math.round(t.wind_direction_10m+180)}deg)`,e(`precip`,t.snowfall>.01?`${t.snowfall.toFixed(1)} cm snow`:`${t.precipitation.toFixed(1)} mm`),e(`visibility`,`${t.visibility>=1e4?Math.round(t.visibility/1e3):(t.visibility/1e3).toFixed(1)} km`),T(`cloud-low`).style.width=`${t.cloud_cover_low}%`,T(`cloud-mid`).style.width=`${t.cloud_cover_mid}%`,T(`cloud-high`).style.width=`${t.cloud_cover_high}%`}}}();async function ui(){let e=++ii,t=await ur(P.location);e===ii&&(L=t.forecast,R=t.source,ai=R===`live`||R===`cache`?L.fetchedAt:Date.now(),ta.setForecast(L),W(R===`demo`?`Offline: showing a demo sky. Retrying automatically.`:R===`stale`?`Offline: showing the last saved forecast.`:``))}function di(e){P.location=e,u({location:e}),function(){let e=new URL(location.href);for(let t of[`lat`,`lon`,`name`])e.searchParams.delete(t);history.replaceState(null,``,e)}(),ra(),W(`Loading ${e.name}…`),ui()}function ea(){let e=Date.now()-ai;L&&e>(R===`demo`||R===`stale`?ri:9e5)&&(ai=Date.now(),ui())}var ta=function(e){let t=T(`time`),n=T(`when`),r=T(`days`),i=T(`play`),a=T(`speed`),o=0,s=w(`UTC`,{});return t.addEventListener(`input`,()=>e.onScrub(o+Number(t.value)*36e5)),i.addEventListener(`click`,()=>e.onPlayToggle()),a.addEventListener(`change`,()=>e.onSpeed(Number(a.value))),T(`now`).addEventListener(`click`,()=>e.onNow()),{setForecast(e){o=e.times[0];let n=e.times[e.times.length-1];t.max=String((n-o)/36e5),s=w(e.timezone,{weekday:`short`,day:`numeric`,month:`short`,hour:`2-digit`,minute:`2-digit`});let i=w(e.timezone,{weekday:`short`}),a=w(e.timezone,{hour:`2-digit`,hourCycle:`h23`});r.replaceChildren(...e.times.filter(e=>Number(a.format(e))===0).map(e=>{let t=document.createElement(`span`);return t.textContent=i.format(e),t.style.left=`${(e-o)/(n-o)*100}%`,t}))},show(e,r,a){t.value=String((e-o)/36e5);let c=`${s.format(e)}${r?` · live`:``}`;n.textContent=c,t.setAttribute(`aria-valuetext`,c),i.textContent=a?`❚❚`:`▶`,i.setAttribute(`aria-label`,a?`Pause timelapse`:`Play timelapse`)}}}({onScrub(e){V=z=!1,B=e,U=0,si=e},onNow(){z=!0,V=!1},onPlayToggle(){(V=!V)&&z&&(B=Date.now(),z=!1)},onSpeed:e=>oi=e});{let e=di,t=T(`search`),n=T(`results`),r=[],i=0,a,o,s=()=>{window.clearTimeout(a),o?.abort(),r=[],n.hidden=!0,t.setAttribute(`aria-expanded`,`false`)},c=n=>{let i=r[n];i&&(e({lat:i.lat,lon:i.lon,name:i.name}),t.value=``,s(),t.blur())},l=e=>{let t=document.createElement(`li`);t.textContent=e,n.replaceChildren(t),n.hidden=!1},u=()=>{n.replaceChildren(...r.map((e,t)=>{let n=document.createElement(`li`);n.role=`option`,n.setAttribute(`aria-selected`,String(t===i)),n.textContent=e.name;let r=document.createElement(`small`);return r.textContent=e.detail,n.append(r),n.addEventListener(`pointerdown`,e=>{e.preventDefault(),c(t)}),n})),n.hidden=!1,t.setAttribute(`aria-expanded`,`true`)};t.addEventListener(`input`,()=>{let e=t.value.trim();if(e.length<2)return s();window.clearTimeout(a),a=window.setTimeout(async()=>{o?.abort();let t=o=new AbortController;try{let n=await er(e,t.signal);if(t!==o||t.signal.aborted)return;r=n,i=0,r.length?u():l(`No matches`)}catch{t.signal.aborted||l(`Search unavailable (offline?)`)}},250)}),t.addEventListener(`keydown`,e=>{e.key===`Escape`?(s(),t.blur()):e.key===`Enter`?c(i):(e.key===`ArrowDown`||e.key===`ArrowUp`)&&r.length&&(e.preventDefault(),i=(i+(e.key===`ArrowDown`?1:-1)+r.length)%r.length,u())}),t.addEventListener(`blur`,s)}var J=T(`preset`),Y=c(),na=Y?[Y,...lt]:lt;function ra(){let e=na.findIndex(e=>e.lat===P.location.lat&&e.lon===P.location.lon);J.value=e<0?``:String(e)}J.append(new Option(`Places…`,``),...na.map((e,t)=>new Option(e.name,String(t)))),J.addEventListener(`change`,()=>{let e=na[Number(J.value)];J.value&&e&&di(e),J.blur()}),ra();var X=T(`sound`),ia=T(`volume`);ia.value=String(P.volume),P.sound&&(X.textContent=`Resume sound`),X.addEventListener(`click`,async()=>{let e=!I.enabled;if(X.setAttribute(`aria-pressed`,String(e)),X.textContent=e?`Sound on`:`Sound off`,u({sound:e}),e)try{await I.enable()}catch(e){console.warn(`Audio unavailable:`,e),X.textContent=`No audio`}else I.disable()}),ia.addEventListener(`input`,()=>{I.setVolume(Number(ia.value)),u({volume:Number(ia.value)})});var aa=T(`unit`);aa.textContent=`°${P.unit}`,aa.addEventListener(`click`,()=>{P.unit=P.unit===`C`?`F`:`C`,aa.textContent=`°${P.unit}`,u({unit:P.unit})});var oa=T(`quality`),sa=()=>P.quality===`high`?`HQ`:`LQ`;oa.textContent=sa(),oa.addEventListener(`click`,()=>{P.quality=P.quality===`high`?`low`:`high`,K.setQuality(P.quality),oa.textContent=sa(),u({quality:P.quality})});var ca=T(`ui`),la=T(`reveal`);function ua(e){ca.hidden=e,la.hidden=!e,e&&document.activeElement?.blur()}T(`zen`).addEventListener(`click`,()=>ua(!0)),la.addEventListener(`click`,()=>ua(!1)),window.addEventListener(`keydown`,e=>{e.key.toLowerCase()!==`h`||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target instanceof HTMLInputElement&&e.target.type===`search`||ua(!ca.hidden)}),function(e,t,n){let r=T(`view-toggle`),a=T(`view`),o=T(`scenery`),s=T(`frame`),c=T(`autopan`),l=T(`cycle`),d=T(`window`),f=0,p=e=>{a.hidden=!e,a.style.top=`${r.getBoundingClientRect().bottom+10}px`,r.setAttribute(`aria-expanded`,String(e))};r.addEventListener(`click`,()=>p(a.hidden===!0)),a.addEventListener(`submit`,e=>e.preventDefault()),window.addEventListener(`keydown`,e=>e.key===`Escape`&&p(!1)),T(`sky`).addEventListener(`pointerdown`,()=>p(!1));let m=e=>{let n=(e=>j.find(t=>t.id===e)??j[0])(e);o.value=n.id,t.setScenery(n.photo?{url:`./scenery/${n.photo.file}`,top:n.photo.top,bottom:n.photo.bottom}:null)},h=e=>{s.value=e,d.className=`window ${e}`,t.glass=e!==`none`},g=()=>{window.clearInterval(f),!e.cycle||j.length<2||(f=window.setInterval(()=>{let t=j[(j.findIndex(t=>t.id===e.scenery)+1)%j.length];e.scenery=t.id,m(t.id)},18e4))};o.append(...j.map(e=>new Option(e.name,e.id))),T(`scenery-row`).hidden=T(`cycle-row`).hidden=j.length<2,m(e.scenery),h(e.frame),c.checked=n.autoPan=e.autoPan,l.checked=e.cycle,g(),o.addEventListener(`change`,()=>{e.scenery=o.value,u({scenery:o.value}),m(o.value),g()}),s.addEventListener(`change`,()=>{let e=i.find(e=>e===s.value)??`none`;u({frame:e}),h(e)}),c.addEventListener(`change`,()=>{n.autoPan=c.checked,u({autoPan:c.checked})}),l.addEventListener(`change`,()=>{e.cycle=l.checked,u({cycle:l.checked}),g()})}(P,K,q);var Z=new r,da=T(`compass-toggle`);function eo(){Z.stop(),q.target=null,da.setAttribute(`aria-pressed`,`false`)}function to(){let e=0;F.addEventListener(`pointerdown`,t=>e=t.clientX);let t=n=>{Math.abs(n.clientX-e)>12||(F.removeEventListener(`pointerup`,t),!Z.active&&P.compass&&no(!0))};F.addEventListener(`pointerup`,t)}async function no(e){let t=t=>{eo(),e&&G(t)};if(!window.isSecureContext)return t(`The compass needs the https:// address of this page.`);try{let n=await Z.start();if(n===`ask-on-tap`&&!e)return to();if(n!==`on`)return t(`Compass access was refused.`)}catch{return t(`Tap Compass again and allow access.`)}da.setAttribute(`aria-pressed`,`true`),window.setTimeout(()=>{e&&Z.active&&Z.heading===null&&t(`No compass reading from this device.`)},3e3)}n()&&(da.hidden=!1,da.addEventListener(`click`,()=>{let e=!Z.active;u({compass:e}),e?no(!0):eo()}),q.onManual=()=>Z.active&&eo(),P.compass&&no(!1));var Q=T(`camera-toggle`),ro=new t(P.cameraFov,e=>u({cameraFov:e}),()=>oo()),io=!1,ao=!1;function oo(){io&&(io=!1,ro.close(),document.body.classList.remove(`camera`),Q.setAttribute(`aria-pressed`,`false`),Q.textContent=`Camera`,T(`align-reset`).hidden=!0,ao||eo())}async function so(){if(!window.isSecureContext||!navigator.mediaDevices)return G(`The camera needs the https:// address of this page.`);io=!0,ao=Z.active,Q.setAttribute(`aria-pressed`,`true`);let e=e=>{io&&(oo(),G(e))};if(await Z.start().catch(()=>`refused`)!==`on`)return e(`The camera view needs motion access to know where you point it.`);try{if(!await ro.open())return}catch(t){return e(t.name===`NotAllowedError`?`Camera access was refused. Allow it in your browser or app settings.`:`No camera available.`)}document.body.classList.add(`camera`),z=!0,V=!1,Q.textContent=`Close camera`,Y&&(Y.lat!==P.location.lat||Y.lon!==P.location.lon)?G(`This is the sky over ${P.location.name}. Close the camera and pick ${Y.name} for where you are.`):G(`Drag to line it up with the real sun or moon. Pinch to resize.`),window.setTimeout(()=>{ro.active&&!Z.pose&&e(`No compass reading from this device, so the sky cannot be lined up.`)},4e3)}n()&&(Q.hidden=!1,Q.addEventListener(`click`,()=>io?oo():void so()));var co={low:[.13,.4],mid:[.57,.2],high:[.3,0]},lo=e=>(e%1+1)%1,uo=-10,es=0,ts=0,ns=0,$=null,rs=T(`window`),is=performance.now(),as=0,os=0;function ss(e){os=requestAnimationFrame(ss);let t=Math.min(.1,(e-is)/1e3);if(is=e,Z.active&&(q.target=Z.heading),q.update(t),!L)return;let n=Date.now(),r=L.times[0],i=L.times[L.times.length-1];V&&(B+=t*oi*ni)>=i&&(B=r);let a=z?n:B,o=z?function(e,t){let n=e.current;if(!n||Math.abs(t-n.time)>27e5)return ti(e,t);let{time:r,...i}=n;return{...i,thunder:+!!nr(n.weather_code),time:t}}(L,n):ti(L,a);Math.abs(a-si)>2*ni&&(U=((si+U-a+N/2)%N+N)%N-N/2),si=a,U*=Math.exp(-t*3),H=H?function(e,t,n){let r={...t};for(let i of nn)r[i]=e[i]+(t[i]-e[i])*n;return r.wind_direction_10m=ei(e.wind_direction_10m,t.wind_direction_10m,n),r.weather_code=t.weather_code,r.is_day=t.is_day,r.thunder=e.thunder+(t.thunder-e.thunder)*n,r}(H,o,1-Math.exp(-t*3.5)):o,$=function(e,t){let n=b(e.time,t.lat,t.lon),r=function(e,t,n,r){let i=h(e),a=p(218.316+13.176396*i),o=p(134.963+13.064993*i)*d,s=p(357.529+.98560028*i)*d,c=p(297.85+12.190749*i)*d,l=p(93.272+13.22935*i)*d,u=p(a+6.289*Math.sin(o)+1.274*Math.sin(2*c-o)+.658*Math.sin(2*c)+.214*Math.sin(2*o)-.186*Math.sin(s)-.114*Math.sin(2*l)+.059*Math.sin(2*c-2*o)+.057*Math.sin(2*c-s-o)+.053*Math.sin(2*c+o)+.046*Math.sin(2*c-s)),y=5.128*Math.sin(l)+.281*Math.sin(o+l)+.278*Math.sin(o-l)+.173*Math.sin(2*c-l),b=.9508+.0518*Math.cos(o)+.0095*Math.cos(2*c-o)+.0078*Math.cos(2*c),x=v(_(u,y,i),t,g(e,n)),ee=x.alt-b*Math.cos(x.alt*d),te=m(Math.cos(y*d)*Math.cos((u-r.lambda)*d),-1,1),S=180-Math.acos(te)*f;return{az:x.az,alt:ee,phaseAngle:S,illumination:(1+Math.cos(S*d))/2,waxing:p(u-r.lambda)<180}}(e.time,t.lat,t.lon,n),i=e.cloud_cover_low/100,a=e.cloud_cover_mid/100,o=e.cloud_cover_high/100,s=x(.55,1,1-(1-i)*(1-a*.75)*(1-o*.2)),c=m((3e4-e.visibility)/29500,0,1),l=m((e.relative_humidity_2m-65)/35,0,1),u=m(c**2.2*.95+l*.18+.04,0,1),S=m(e.thunder+e.precipitation/10,0,1),ne=e.snowfall>.01?e.rain:Math.max(e.rain,e.precipitation),re=ne>.02?m(Math.sqrt(ne/6),.12,1):0,ie=e.snowfall>.01?m(Math.sqrt(e.snowfall/2),.15,1):0,C=x(-2,12,r.alt)*r.illumination,ae=(1-x(-15,-5,n.alt))*(1-.45*C)*(1-u*.8),oe=4*Math.max(i,a)*(1-Math.max(i,a)),se=x(-2,3,n.alt)*(1-x(14,32,n.alt))*oe*(1-s);return{sun:n,moon:r,sunDir:y(n),moonDir:y(r),toEquatorial:function(e,t){let n=e*d,r=t*d,i=Math.sin(n),a=Math.cos(n),o=Math.sin(r),s=Math.cos(r),c=[-o,s,0],l=[a*s,a*o,i],u=[-i*s,-i*o,a];return new Float32Array([...c,...l,...u])}(t.lat,g(e.time,t.lon)),sunLight:te(ee(n.alt),s),sunLightHigh:te(ee(n.alt+5),s*.6),cover:[i,a,o],overcast:s,storm:S,haze:u,starVis:ae,moonLight:C,rays:se,rain:re,snow:ie}}({...H,time:a+U},P.location);let s=(H.wind_direction_10m+180)*Math.PI/180,c=[Math.sin(s),Math.cos(s)],l=t*(2+H.wind_speed_10m)*(V?1+oi:1)*2e-5;for(let[e,t]of[[co.low,1],[co.mid,1.5]])e[0]=lo(e[0]+c[0]*l*t),e[1]=lo(e[1]+c[1]*l*t);co.high[0]=lo(co.high[0]+l*.5);let u=e/1e3,S=(.3+.7*x(-9,12,$.sun.alt)).toFixed(2);rs.style.getPropertyValue(`--daylight`)!==S&&rs.style.setProperty(`--daylight`,S);let ne=function(e,t,n){t>.5&&e>ns?(ns>0&&(uo=e,es=n+(Math.random()-.5)*140,ts=.45+Math.random()*.55,I.thunder(.5+Math.random()*2,ts)),ns=e+6+Math.random()*20):t<=.5&&(ns=0);let r=e-uo;return r>.9?0:ts*(Math.exp(-r*14)+.7*Math.exp(-(((r-.22)*16)**2)))}(u,H.thunder,q.yaw);if(ro.active?ro.render({scene:$,time:a+U,live:z,location:P.location,timezone:L.timezone,windFrom:H.wind_direction_10m,windSpeed:H.wind_speed_10m,pose:Z.pose,dt:t}):K.render({scene:$,yaw:q.yaw,time:u,cloudOffsets:co,windDir:c,windSpeed:H.wind_speed_10m,flash:ne,flashAz:es}),(as+=t)>.1){as=0,li.show(o,P.location,P.unit),ta.show(a,z,V);let e=1-x(8,25,H.wind_speed_10m);I.update({windKmh:H.wind_speed_10m,rain:$.rain,night:(1-x(-10,-2,$.sun.alt))*e*(1-$.overcast)*($.rain>0?0:1)}),ea()}}document.addEventListener(`visibilitychange`,()=>{cancelAnimationFrame(os),document.hidden&&oo(),document.hidden||(is=performance.now(),ea(),os=requestAnimationFrame(ss))}),window.addEventListener(`online`,()=>void ui()),W(`Loading ${P.location.name}…`),ui(),os=requestAnimationFrame(ss);