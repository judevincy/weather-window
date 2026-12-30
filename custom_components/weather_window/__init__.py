"""Weather Window: a live procedural sky panorama as a Home Assistant sidebar panel."""

from pathlib import Path
from urllib.parse import urlencode

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration
from homeassistant.util.hass_dict import HassKey

DOMAIN = "weather_window"
PANEL_PATH = "weather-window"
STATIC_URL = "/weather_window_static"
_STATIC_REGISTERED: HassKey[bool] = HassKey(f"{DOMAIN}_static")


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Serve the bundled web app and add it to the sidebar."""
    # A static path cannot be removed, so register it only once per run.
    if not hass.data.get(_STATIC_REGISTERED):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), False)]
        )
        hass.data[_STATIC_REGISTERED] = True

    integration = await async_get_integration(hass, DOMAIN)
    # The home location goes in the fragment, which is never sent to a server.
    home = urlencode(
        {
            "home_lat": round(hass.config.latitude, 4),
            "home_lon": round(hass.config.longitude, 4),
            "home_name": hass.config.location_name,
        }
    )
    frontend.async_register_built_in_panel(
        hass,
        "iframe",
        sidebar_title="Weather Window",
        sidebar_icon="mdi:weather-sunset",
        frontend_url_path=PANEL_PATH,
        config={"url": f"{STATIC_URL}/index.html?v={integration.version}#{home}"},
        require_admin=False,
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the sidebar panel."""
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True
