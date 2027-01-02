#!/usr/bin/env python3

# Filename:    check_coverage.py
# Author:      Homelab-Alpha
# Date:        2027-01-02
# Version:     1.1.0

# Description: Checks that the tests run every line of the integration. The
#              quality scale of Home Assistant asks for more than 95% of the
#              lines of every module, and every line of the config flow. It
#              combines what the tests measured, and prints a table.
#
#              It needs the Python environment of home_assistant.py.
#
# Usage:
#   export COVERAGE_FILE=/tmp/dynamis_coverage/data
#   python -m coverage run --rcfile=tests/integration/coverage.ini \
#     -m unittest discover -s tests/integration
#   python tests/integration/home_assistant.py
#   python tests/integration/find_battery.py
#   python tests/integration/check_coverage.py

from __future__ import annotations

from pathlib import Path
import sys

import coverage

ROOT = Path(__file__).resolve().parents[2]
MODULES = ROOT / "custom_components/dynamis"


def main() -> None:
    """Print the coverage of every module, and fail when a line is missing."""
    data = coverage.Coverage(config_file=str(Path(__file__).with_name("coverage.ini")))
    data.combine(keep=True)
    is_good = True
    print(f"| {'Module':<23} | {'Coverage':>8} | Missing lines |")
    print(f"| :{'-' * 22} | {'-' * 7}: | :------------ |")
    for path in sorted(MODULES.glob("*.py")):
        _, lines, _, missing, text = data.analysis2(str(path))
        share = 100 * (len(lines) - len(missing)) / len(lines) if lines else 100.0
        is_good = is_good and not missing
        print(f"| {path.name:<23} | {share:>7.1f}% | {text:<13} |")
    sys.exit(0 if is_good else 1)


if __name__ == "__main__":
    main()
