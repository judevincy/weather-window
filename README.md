<div align="center"><center>

# 🌤️ Weather Window

[<img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=Judev&button_colour=FFDD00&font_colour=000000&font_family=Cookie&outline_colour=000000&coffee_colour=ffffff" alt="Buy me a coffee" width="220">](https://buymeacoffee.com/judev)

**A live window onto the sky, anywhere in the world.**<br>
A 360° sky and weather panorama with its own soundscape, in your Home Assistant sidebar. No accounts or API keys.

![Home Assistant](https://img.shields.io/badge/Home%20Assistant-integration-41BDF5?logo=homeassistant&logoColor=white)
![API keys](https://img.shields.io/badge/API%20keys-none-brightgreen)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

[Features](#features) · [Install](#install) · [Controls](#controls) · [Troubleshooting](#troubleshooting) · [Notes](#notes) · [Support](#support) · [Forum](https://community.home-assistant.io/t/weather-window-a-live-360-sky-for-your-sidebar-with-a-camera-view-on-your-phone/1041673)

<img src="docs/timelapse.gif" alt="A forecast day played as a timelapse: morning drizzle, sunshine, then dusk" width="720">

Built with Claude.

</center></div>

## Features
- Sky colour from the real sun position: night, twilight, golden hour, midday, overcast and storm
- Sun, moon with its current phase, stars and a faint Milky Way
- Three cloud layers (low, mid, high) driven by the forecast, drifting with the wind
- Rain, snow, haze, sun shafts and lightning during thunderstorms
- A 7-day timeline you can scrub or play as a timelapse
- Wind, rain, thunder and night sounds, all generated in the browser
- On phones and tablets the view follows the compass, so it turns as you do
- Camera view on phones and tablets: sun, moon, today's sun path, stars and forecast rain or snow drawn over the live camera
- Optional window frames (cottage, sash, picture window) with raindrops on the glass
- Six real 360° landscapes (Alps, forest, lake, beach, city, snow) or drawn hills, with the live sky behind them
- Optional slow pan and automatic scenery change
- City search, your own list of saved places on all your devices, °C or °F, and a zen mode that hides the controls
- Starts at your Home Assistant home location

<div align="center"><center>
<img src="docs/camera.jpg" alt="Camera view with the sun's path and hour marks drawn over a real cloudy sky" width="560"><br>
<em>Camera view on a phone</em>
</center></div>

## Install

Needs Home Assistant 2026.12 or newer.

### 1. Download it
- **Marketplace / HACS (recommended):** search for **Weather Window** and download it.
- **If it does not show up in search:** open the **⋮** menu, choose **Custom repositories**, add `https://github.com/judevincy/weather-window` with type **Integration**, then download it.
- **By hand:** choose **Code > Download ZIP** and copy `custom_components/weather_window` into `/config/custom_components/`.

### 2. Restart Home Assistant

### 3. Add the integration
Go to **Settings > Devices & services > Add integration** and choose **Weather Window**. It appears in the sidebar.

## Controls

| Do this | To |
|---|---|
| Drag, swipe or press ← → | Look around |
| Turn your phone or tablet | Look around with the compass (https only) |
| **Compass** | Turn compass following on or off |
| **Camera** | Phones and tablets: see the sky over your real surroundings. Tap **Line up**, then tap the real sun or moon on the screen (do not look straight at the sun). You can also drag to line it up and pinch to resize. Move the timeline to look ahead; a dashed ring marks the sun now |
| Search, then **Save** | Keep a place in your list. **Remove** takes it out again |
| **View** | Choose the scenery, window frame, slow pan or scene change |
| Press `H` or **Zen** | Hide or show the controls |
| Move the bottom slider | Jump to any hour in the next 7 days |
| ▶ | Play a timelapse |
| **Now** | Go back to live |
| **Sound off** | Turn sound on |
| **HQ / LQ** | Change picture quality |

## Run it without Home Assistant

The app is plain static files with no backend. Needs Node 22.12+ to build.

```bash
npm ci
npm run dev          # http://localhost:5173
npm run build        # static output in dist/
```

**Docker Compose** (port 8090):

```bash
docker compose up -d --build
# other port, local only:
WEATHER_WINDOW_BIND=127.0.0.1 WEATHER_WINDOW_PORT=9000 docker compose up -d --build
```

**Nginx:** copy `dist/` to `/var/www/weather-window/` and use `nginx.conf.example` as the site config.

A link can open a given place: `/?lat=57.12&lon=-4.71&name=Highlands`.

## Troubleshooting
| Problem | Check |
|---|---|
| **Weather Window** is missing from Add integration | Restart Home Assistant, then refresh the browser |
| "Offline: showing a demo sky" | The browser can reach `api.open-meteo.com` |
| "The weather service has had too many requests" | Open-Meteo limits free requests per internet address, which a VPN or shared connection can use up. It tries again within an hour |
| City search does not work | The browser can reach `geocoding-api.open-meteo.com` |
| Compass does nothing | Open Home Assistant by its `https://` address. Tap the sky or **Compass** once and allow access |
| No **Camera** button | It only appears on phones and tablets |
| Camera does not open | Use the `https://` address and allow camera and motion access |
| Camera view is off to one side | Phone compasses are often 5 to 15° out, more near metal, cars or a magnetic case. Move the phone in a figure of 8, or tap **Line up**. **Reset** goes back to the compass |
| No sound | Press **Sound off**. Sound never starts by itself |
| Slow or choppy | Press **HQ** to switch to **LQ** |
| Old version still showing after an update | Restart Home Assistant, then refresh the browser |

## Tuning

| What | Where | Effect |
| --- | --- | --- |
| `maxDpr`, `skyScale`, `octaves` per HQ/LQ | `QUALITY` in `src/render/renderer.ts` | Sharpness against GPU load. `skyScale` (cloud pass resolution) matters most. |
| `mix(0.73, 0.22, uCover.x)` (also `.y`, `.z`) | `src/shaders/sky.frag` | Noise threshold at 0 % → 100 % cover. Lower numbers mean denser clouds. |
| `0.13` / `0.17` / `0.30` after `th` | same | Edge softness of low / mid / high cloud. |
| `2.1`, `3.4`, `2.6` in `plane(dir, …) * n` | same | Cloud size (bigger number, smaller clouds). |
| `0.00002` in `drift` | `src/main.ts` | Cloud speed per km/h of wind. |
| `overcast`, `haze`, `rays` | `src/render/lighting.ts` | How weather maps to greyness, fog and sun shafts. |
| `TAU_R`, `TAU_M` | `src/shaders/common.glsl` (and `sunColor` in `lighting.ts`) | Sky and sunset colour. |

After changing the web app, run `npm run build:ha`, raise `version` in `manifest.json` and publish a release.

## Notes
- Forecasts are cached per place for 15 minutes. Offline, the last saved forecast (up to 24 hours old) is used, then a demo sky.
- Saved places are kept with your Home Assistant login, so every device you sign in on shows the same list. Other users have their own. Your Home Assistant home is always in it. Without Home Assistant, places stay in the browser.
- The view reaches about 72° above the horizon, so a sun or moon almost overhead is out of frame.
- Your home location is passed to the panel in the address fragment. Forecast requests for it go from your browser to Open-Meteo.
- In the camera view the gyroscope moves the picture and the compass only corrects it slowly. Once you line it up, the compass is ignored until you tap **Reset** or close the camera.
- The camera picture stays on your device. It is never recorded or uploaded, and the camera switches off when you leave the page.
- Star positions: d3-celestial (BSD 3-Clause), see `public/THIRD_PARTY.md`.
- Scenery: CC0 panoramas from [Poly Haven](https://polyhaven.com/), see `public/scenery/CREDITS.md`.
- Data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, free for non-commercial use). Check its terms.
- Code: `src/shaders/` graphics, `src/astro/` sun and moon, `src/weather/` forecast, `src/audio/` sound, `src/ui/` controls.

## Support
Questions and ideas: [Home Assistant forum topic](https://community.home-assistant.io/t/weather-window-a-live-360-sky-for-your-sidebar-with-a-camera-view-on-your-phone/1041673). Bugs: [GitHub issues](https://github.com/judevincy/weather-window/issues).

Weather Window is free. If you enjoy it, you can [buy me a coffee](https://buymeacoffee.com/judev).
