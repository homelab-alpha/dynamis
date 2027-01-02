"""A simulated battery that answers as the local API does, for the integration tests."""

from __future__ import annotations

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import secrets
import ssl
import subprocess
import threading
import time
from typing import Any
from urllib.parse import parse_qs, urlparse
from urllib.request import AbstractDigestAuthHandler, parse_http_list, parse_keqv_list

# Values of the main unit and two extra battery packs. The serial numbers are not real.
VALUES: dict[int, Any] = {
    0: "TEST-0", 9008: "TEST-MAIN", 9032: "TEST-PACK-1", 9051: "TEST-PACK-2",
    6000: -812, 6001: 1002, 6002: 55, 9405: 55.4, 11005: 41, 142: 5.38, 6105: 10,
    9000: 55, 9001: 90, 9002: 100, 9003: 120, 9004: 51.2, 9009: 3.31, 9011: 3.32, 9012: 24, 9013: -7.42, 11042: 31,
    9079: 2, 9080: 0, 9081: 21, 9082: 0,
    9016: 56, 9018: 99, 9019: 118, 9020: 51.1, 9021: 3.31, 9023: 3.33, 9030: 22, 19173: -4.11, 9085: 28,
    9095: 2, 9096: 1, 9097: 21, 9098: 12,
    9035: 55, 9037: 99, 9038: 118, 9039: 51.3, 9040: 3.31, 9042: 3.32, 9049: 22, 19174: -4.09, 9101: 28,
    9111: 3, 9112: 0, 9113: 21, 9114: 0,
    1501: 400, 1600: 36.2, 1601: 0, 1602: 33.1, 1603: 33, 1632: 5.52, 1633: 0, 1634: 3.02, 1635: 3.03,
    1664: 200, 1665: 0, 1666: 100, 1667: 100, 7636: 30, 7637: 31, 7640: 32, 7641: 33,
    26910: 7, 26911: 4, 26912: 7, 7127: 8, 8138: None, 8102: 3, 8132: 99, 8133: None,
    120: 4, 7101: 1, 11006: 10, 2618: 1001, 2101: 0, 2108: 812, 11010: 800, 11011: 2400, 680: 1, 11039: 0, 7171: 2,
    8646: 30, 8647: 0x0C1E, 2802: 800, 1118: 10115, 1109: 10049, 1119: 143, 1120: 10177, 1136: 10177, 1137: 11049,
    1138: 10177, 1139: 11049, 2600: 231.4, 2612: 50.01, 2275: 812, 2098: 820, 2097: -97, 2099: 0.99, 2095: 50.0,
    8100: None, 11009: 1200, 606: 1002, 669: 1000, 667: 0, 7120: 1000, 11016: -12,
    2107: 1000.5, 2104: 800.2, 11035: 0, 11034: 0, 11037: 0, 2105: 0.0, 9285: 0, 9284: 0,
    1502: 0.55, 1505: 120.25, 6004: 2.1, 6005: 1.4, 6006: 900, 6007: 810,
}  # fmt: skip
# The answer of Sys.GetConfig. The MAC address and the serial number are not real.
NONCE = secrets.token_hex(16)
INFO: dict[str, Any] = {"type": "CMS-SF2000", "fw": "V1.0.00_TEST", "sn": "TEST-0", "mac": "02:00:00:00:00:01"}


class MockBattery:
    """A battery whose values, speed, and faults a test can change."""

    def __init__(self, port: int = 0, host: str = "127.0.0.1") -> None:
        """Prepare the server on this computer."""
        self.silent: set[str] = set()
        self.values = dict(VALUES)
        self.info: Any = None
        self.delay = 0.0
        self.status = 200
        self.is_empty = False
        self.body: bytes | None = None
        # The protocol HTTP Digest. The battery can tell what to put in the hash, or leave that to the client.
        self.password: str | None = None
        self.passwords: list[str] = []
        self.nonce: str | None = NONCE
        self.refusals = 0
        self.location: str | None = None
        self.was_followed = False
        self.max_keys = 60
        self.requests: list[tuple[float, float, tuple[int, ...]]] = []
        battery = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                if self.connection.getsockname()[0] in battery.silent:
                    return
                if "Sys.GetConfig" in self.path and battery.info is not None:
                    self._send(200, json.dumps({"device": battery.info}).encode())
                    return
                if battery.password and not battery.is_signed_in(self.path, self.headers.get("Authorization", "")):
                    battery.refusals += 1
                    self._send(401, b"")
                    return
                if self.path == "/elsewhere":
                    battery.was_followed = True
                    self._send(200, json.dumps({str(key): value for key, value in battery.values.items()}).encode())
                    return
                if "GetData" not in self.path:
                    # The integration for Indevolt of Home Assistant itself also finds the battery.
                    self.send_error(404)
                    return
                start = time.monotonic()
                keys = tuple(json.loads(parse_qs(urlparse(self.path).query)["config"][0])["t"])
                time.sleep(battery.delay)
                values = {str(key): battery.values[key] for key in keys if key in battery.values}
                body = battery.body or json.dumps({} if battery.is_empty else values).encode()
                status = 500 if len(keys) > battery.max_keys else battery.status
                battery.requests.append((start, time.monotonic(), keys))
                self._send(status, body)

            def _send(self, status: int, body: bytes) -> None:
                try:
                    self.send_response(status)
                    self.send_header("Content-Type", "application/json")
                    if status == 401 and battery.nonce:
                        text = f'Digest realm="battery", nonce="{battery.nonce}", qop="auth", algorithm=MD5'
                        self.send_header("WWW-Authenticate", text)
                    if battery.location and "GetData" in self.path:
                        self.send_header("Location", battery.location)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                except OSError:
                    pass

            def log_message(self, *args: object) -> None:
                pass

        self._server = ThreadingHTTPServer((host, port), Handler)
        self.port = self._server.server_address[1]

    @property
    def address(self) -> str:
        """Return the URL of the API."""
        return f"http://127.0.0.1:{self.port}/rpc/Indevolt.GetData"

    def lock(self) -> str:
        """Ask for a new password from now on, and return it."""
        self.password = secrets.token_hex(8)
        self.passwords.append(self.password)
        return self.password

    def is_signed_in(self, path: str, header: str) -> bool:
        """Return if the hash fits the password, see RFC 7616."""
        fields = parse_keqv_list(parse_http_list(header.removeprefix("Digest ")))
        if fields.get("username") != "opend" or fields.get("uri") != path:
            return False
        if self.nonce and fields["nonce"] != self.nonce:
            return False
        digest, _ = AbstractDigestAuthHandler().get_algorithm_impls("MD5")
        user = digest(f"opend:{fields['realm']}:{self.password}")
        middle = ":".join(fields[name] for name in ("nonce", "nc", "cnonce", "qop"))
        return bool(fields["response"] == digest(f"{user}:{middle}:{digest(f'GET:{path}')}"))

    def encrypt(self, folder: Path) -> None:
        """Answer with https, and a certificate that nobody trusts."""
        files = (str(folder / "certificate.pem"), str(folder / "key.pem"))
        command = ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost"]
        subprocess.run([*command, "-out", files[0], "-keyout", files[1]], check=True, capture_output=True)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        context.load_cert_chain(*files)
        self._server.socket = context.wrap_socket(self._server.socket, server_side=True)

    def start(self) -> None:
        """Start to answer."""
        threading.Thread(target=self._server.serve_forever, daemon=True).start()

    def stop(self) -> None:
        """Stop to answer."""
        self._server.shutdown()
        self._server.server_close()
