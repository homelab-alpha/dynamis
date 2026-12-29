"""The dashboard card, which is a part of the integration."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir
from homeassistant.loader import async_get_integration

from .const import DOMAIN

CARD_FILE = "dynamis_card.js"
CARD_URL = f"/{DOMAIN}/{CARD_FILE}"
OLD_CARD_ISSUE = "old_card"


async def async_setup_card(hass: HomeAssistant) -> None:
    """Load the card on every dashboard. The version in the URL makes the browser take a new file."""
    path = Path(__file__).parent / "frontend" / CARD_FILE
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(path), True)])
    integration = await async_get_integration(hass, DOMAIN)
    add_extra_js_url(hass, f"{CARD_URL}?v={integration.version}")


async def async_check_old_card(hass: HomeAssistant) -> None:
    """Tell the user when the card of an earlier version is still a resource of the dashboards.

    The browser uses the card that it loads first, so the old card can hide the new one.
    """
    if (lovelace := hass.data.get(LOVELACE_DATA)) is None:
        return
    await lovelace.resources.async_get_info()
    old = next((item["url"] for item in lovelace.resources.async_items() if CARD_FILE in item["url"]), None)
    if old is None:
        ir.async_delete_issue(hass, DOMAIN, OLD_CARD_ISSUE)
        return
    ir.async_create_issue(
        hass,
        DOMAIN,
        OLD_CARD_ISSUE,
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key=OLD_CARD_ISSUE,
        translation_placeholders={"url": old},
    )
