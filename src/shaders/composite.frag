// Pass 2 (full resolution): stars, sun, moon, sun shafts, terrain and precipitation.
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
  lit *= mix(vec3(0.085, 0.11, 0.19), vec3(1.0 - 0.28 * uOvercast - 0.2 * uStorm), day);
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
