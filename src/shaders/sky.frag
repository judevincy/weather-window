// Pass 1 (reduced resolution): atmosphere and the three cloud decks.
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
