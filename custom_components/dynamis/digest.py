"""Sign in to the local API with the protocol HTTP Digest.

The battery compares a hash of the password, so the password itself is never on
the network.
"""

from __future__ import annotations

from secrets import token_hex
from types import SimpleNamespace
from typing import Any

from aiohttp import ClientHandlerType, ClientRequest, ClientResponse, DigestAuthMiddleware

# The name is the same for every battery:
# https://docs.indevolt.com/docs/hardware/open-data/http
USER = "opend"


class DigestAuth:
    """Answer the battery when it asks for the password."""

    def __init__(self, password: str) -> None:
        """Keep the password."""
        self._digest = DigestAuthMiddleware(USER, password)

    async def __call__(self, request: ClientRequest, handler: ClientHandlerType) -> ClientResponse:
        """Send a request, and once more with the hash when the battery refuses it.

        A server normally tells what to put in the hash. The documentation of Indevolt lets the client make that up, so
        Dynamis does that when the battery does not tell it.
        """
        answers: list[ClientResponse] = []

        async def send(request: ClientRequest) -> Any:
            response = await handler(request)
            answers.append(response)
            if response.status != 401 or len(answers) > 1:
                return response
            response.close()
            challenge = response.headers.get("WWW-Authenticate") or _own_challenge()
            return SimpleNamespace(status=401, headers={"www-authenticate": challenge}, url=response.url)

        await self._digest(request, send)
        return answers[-1]


def _own_challenge() -> str:
    """Return what a server normally asks."""
    return f'Digest realm="{token_hex(8)}", nonce="{token_hex(16)}", qop="auth", algorithm=MD5'
