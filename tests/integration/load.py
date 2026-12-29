"""Load modules of the integration without Home Assistant.

The package itself imports Home Assistant. The modules with the schedule, the
values, and the sensors do not, so an empty package around them is enough.
"""

from __future__ import annotations

import importlib
from pathlib import Path
import sys
from types import ModuleType

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = "dynamis_without_home_assistant"


def load(name: str) -> ModuleType:
    """Return a module of the integration."""
    if PACKAGE not in sys.modules:
        package = ModuleType(PACKAGE)
        package.__path__ = [str(ROOT / "custom_components" / "dynamis")]
        sys.modules[PACKAGE] = package
    return importlib.import_module(f"{PACKAGE}.{name}")
