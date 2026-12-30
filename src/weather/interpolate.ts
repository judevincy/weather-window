import { isThunder } from './codes';
import { FIELDS, type Conditions, type Forecast, type Sample } from './types';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Shortest-path interpolation between compass bearings. */
export const lerpAngle = (a: number, b: number, t: number): number =>
  (((a + ((((b - a) % 360) + 540) % 360 - 180) * t) % 360) + 360) % 360;

function blend(a: Sample, b: Sample, t: number): Sample {
  const out = { ...a };
  for (const f of FIELDS) out[f] = lerp(a[f], b[f], t);
  out.wind_direction_10m = lerpAngle(a.wind_direction_10m, b.wind_direction_10m, t);
  // Categorical fields must not be averaged.
  out.weather_code = t < 0.5 ? a.weather_code : b.weather_code;
  out.is_day = t < 0.5 ? a.is_day : b.is_day;
  return out;
}

export function conditionsAt(forecast: Forecast, time: number): Conditions {
  const { times, hours } = forecast;
  const last = times.length - 1;
  let i = 0;
  while (i < last - 1 && times[i + 1]! <= time) i++;
  const span = times[i + 1]! - times[i]!;
  const t = Math.min(1, Math.max(0, (time - times[i]!) / span));
  const a = hours[i]!;
  const b = hours[i + 1]!;
  return {
    ...blend(a, b, t),
    thunder: lerp(isThunder(a.weather_code) ? 1 : 0, isThunder(b.weather_code) ? 1 : 0, t),
    time,
  };
}

/** For the live view prefer the API's 15-minute "current" block over the hourly curve. */
export function liveConditions(forecast: Forecast, now: number): Conditions {
  const cur = forecast.current;
  if (!cur || Math.abs(now - cur.time) > 45 * 60_000) return conditionsAt(forecast, now);
  const { time: _observed, ...sample } = cur;
  return { ...sample, thunder: isThunder(cur.weather_code) ? 1 : 0, time: now };
}
