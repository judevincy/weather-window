# Weather Window

A self-hosted, live 360° sky and weather panorama. WebGL2 shaders (WebGL1 fallback), Open-Meteo data (no API key), and a soundscape synthesised with Web Audio. The build is plain static files: no backend, no external assets.

**Controls:** drag/swipe or ← → to look around · `H` zen mode · bottom bar scrubs the 7-day forecast.

**Link to a place:** `/?lat=57.12&lon=-4.71&name=Highlands` (overrides the saved place until you pick another).

## Home Assistant

Adds **Weather Window** to the sidebar, served by Home Assistant itself. It starts at your home location (and keeps it as the first preset). No Node, Docker or extra port is needed.

**Marketplace (HACS)**

1. Marketplace → ⋮ → Custom repositories → add `https://github.com/judevincy/weather-window`, type **Integration**.
2. Download **Weather Window** and restart Home Assistant.
3. Settings → Devices & services → Add integration → **Weather Window**.

**By hand:** copy `custom_components/weather_window` to `/config/custom_components/`, restart, then do step 3.

After changing the web app, run `npm run build:ha`, raise `version` in `manifest.json` (it busts the browser cache) and publish a release.

## Develop

Needs Node 22.12+.

```bash
npm ci
npm run dev          # http://localhost:5173
npm run build        # type-check, then static output in dist/
```

## Deploy natively (Debian 13 + nginx)

Debian 13's packaged Node is older than Vite needs, so build elsewhere (or with Node 22.12+) and copy `dist/`.

```bash
sudo apt install nginx
sudo mkdir -p /var/www/weather-window
sudo cp -r dist/. /var/www/weather-window/
sudo cp nginx.conf.example /etc/nginx/sites-available/weather-window
sudo ln -s /etc/nginx/sites-available/weather-window /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

It listens on **8090**.

## Deploy with Docker Compose

```bash
docker compose up -d --build
# other port, local only:
WEATHER_WINDOW_BIND=127.0.0.1 WEATHER_WINDOW_PORT=9000 docker compose up -d --build
```

## Tuning

| What | Where | Effect |
| --- | --- | --- |
| `maxDpr`, `skyScale`, `octaves` per HQ/LQ | `QUALITY` in `src/render/renderer.ts` | Sharpness against GPU load. `skyScale` (cloud pass resolution) matters most. |
| `mix(0.73, 0.22, uCover.x)` (also `.y`, `.z`) | `src/shaders/sky.frag` | Noise threshold at 0 % → 100 % cover. Lower numbers mean denser clouds. |
| `0.13` / `0.17` / `0.30` after `th` | same | Edge softness of low / mid / high cloud. |
| `2.1`, `3.4`, `2.6` in `plane(dir, …) * n` | same | Cloud size (bigger number, smaller clouds). |
| `0.00006` in `drift` | `src/main.ts` | Cloud speed per km/h of wind. |
| `overcast`, `haze`, `rays` | `src/render/lighting.ts` | How weather maps to greyness, fog and sun shafts. |
| `TAU_R`, `TAU_M` | `src/shaders/common.glsl` (and `sunColor` in `lighting.ts`) | Sky and sunset colour. |

## Notes

- Forecasts are cached per place for 15 minutes. Offline, the last saved forecast (up to 24 h old) is used, then a synthetic demo sky.
- Sound starts off on every visit (browser autoplay rules); volume and the last choice are remembered.
- The view covers elevations from just below the horizon to about 72°, so a near-overhead sun or moon is above the frame.
- Open-Meteo's free API is for non-commercial use. Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).

## Layout

`src/shaders/` GLSL · `src/render/` renderer and weather→light mapping · `src/astro/` sun and moon · `src/weather/` client, cache, interpolation · `src/audio/` sound engine · `src/ui/` controls · `src/main.ts` wiring.

## Licence

MIT, see `LICENSE`. Weather data is Open-Meteo's and keeps its own terms.
