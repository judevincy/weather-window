import { conditionLabel } from '../weather/codes';
import type { Conditions, Location } from '../weather/types';
import { byId, compassPoint, temperature, type Unit } from './format';

export function initTelemetry() {
  const text = (id: string, value: string): void => {
    const el = byId(id);
    if (el.textContent !== value) el.textContent = value;
  };
  return {
    show(c: Conditions, loc: Location, unit: Unit): void {
      text('place', loc.name);
      text('temp', temperature(c.temperature_2m, unit));
      text('condition', conditionLabel(c.weather_code));
      text('feels', `Feels ${temperature(c.apparent_temperature, unit)} · ${Math.round(c.relative_humidity_2m)}% RH · ${Math.round(c.surface_pressure)} hPa`);
      text('wind', `${Math.round(c.wind_speed_10m)} km/h ${compassPoint(c.wind_direction_10m)}`);
      // The arrow points where the wind is going.
      byId('wind-arrow').style.transform = `rotate(${Math.round(c.wind_direction_10m + 180)}deg)`;
      text('precip', c.snowfall > 0.01 ? `${c.snowfall.toFixed(1)} cm snow` : `${c.precipitation.toFixed(1)} mm`);
      text('visibility', `${c.visibility >= 10_000 ? Math.round(c.visibility / 1000) : (c.visibility / 1000).toFixed(1)} km`);
      byId('cloud-low').style.width = `${c.cloud_cover_low}%`;
      byId('cloud-mid').style.width = `${c.cloud_cover_mid}%`;
      byId('cloud-high').style.width = `${c.cloud_cover_high}%`;
    },
  };
}
