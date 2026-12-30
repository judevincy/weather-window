"""One-click setup: there is nothing to configure."""

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from . import DOMAIN


class WeatherWindowConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add the Weather Window panel after a single confirmation."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Weather Window", data={})
