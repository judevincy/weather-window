// Shared by both passes: camera mapping, noise, and the analytic atmosphere.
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
