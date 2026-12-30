"""The local API of the battery."""

from __future__ import annotations

import asyncio
from collections.abc import Iterable
import json
from typing import Any
from urllib.parse import quote

import aiohttp
from yarl import URL

from .battery import BatteryInfo
from .const import API_PATH, DEFAULT_PORT, INFO_PATH, REQUEST_TIMEOUT
from .schedule import Failure, ReadError

HEADERS = {"Accept": "application/json", "Connection": "close"}


def normalize_address(text: str) -> str:
    """Return the URL of the API for an address, with or without a port or a path.

    Raises ValueError when the text is not an address.
    """
    text = text.strip()
    if not text:
        raise ValueError("empty address")
    url = URL(text if "://" in text else f"http://{text}")
    if url.scheme not in ("http", "https") or not url.host or any(char.isspace() for char in url.host):
        raise ValueError("not an address")
    port = url.explicit_port or DEFAULT_PORT
    return str(URL.build(scheme=url.scheme, host=url.host, port=port, path=API_PATH))


class DynamisClient:
    """Read keys from the battery, one request at a time."""

    def __init__(self, session: aiohttp.ClientSession, url: str) -> None:
        """Keep the session and the URL."""
        self._session = session
        self._url = url
        self._lock = asyncio.Lock()

    async def read(self, keys: Iterable[int]) -> dict[int, Any]:
        """Return the values of the keys. A key that the battery does not have is left out."""
        wanted = tuple(keys)
        query = quote(json.dumps({"t": wanted}, separators=(",", ":")), safe="")
        data = await self._get(URL(f"{self._url}?config={query}", encoded=True))
        values = {key: data[str(key)] for key in wanted if str(key) in data}
        if not values:
            raise ReadError(Failure.EMPTY, "the answer is empty")
        return values

    async def read_info(self) -> BatteryInfo:
        """Return the model, the firmware, and the MAC address."""
        data = (await self._get(URL(self._url).with_path(INFO_PATH))).get("device")
        if not isinstance(data, dict):
            raise ReadError(Failure.EMPTY, "the answer has no device")
        return BatteryInfo(model=_text(data.get("type")), firmware=_text(data.get("fw")), mac=_text(data.get("mac")))

    async def _get(self, url: URL) -> dict[str, Any]:
        """Send one request, and return the object in the answer."""
        async with self._lock:
            try:
                async with asyncio.timeout(REQUEST_TIMEOUT), self._session.get(url, headers=HEADERS) as response:
                    body = await response.text()
                    status = response.status
            except TimeoutError as err:
                raise ReadError(Failure.TIMEOUT, f"no answer within {REQUEST_TIMEOUT:.0f} seconds") from err
            except (aiohttp.ClientError, OSError) as err:
                raise ReadError(Failure.TIMEOUT, f"no connection: {type(err).__name__}") from err
            except ValueError as err:
                raise ReadError(Failure.ERROR, "the answer is not text") from err
        if status != 200:
            raise ReadError(Failure.ERROR, f"HTTP status {status}")
        try:
            data = json.loads(body)
        except ValueError as err:
            raise ReadError(Failure.ERROR, "the answer is not valid JSON") from err
        if not isinstance(data, dict):
            raise ReadError(Failure.ERROR, "the answer has no values")
        return data


def _text(value: Any) -> str | None:
    """Return a text that is not empty, or None."""
    return value.strip() or None if isinstance(value, str) else None
