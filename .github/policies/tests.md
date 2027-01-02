# Tests

- **Policy ID:** ENG-TEST-001
- **Version:** 1.9.1
- **Status:** Active
- **Effective Date:** 2027-01-02
- **Owner:** Homelab-Alpha
- **Applies To:** All repositories using GitHub Actions within the organization

> [!IMPORTANT]
>
> This is a living document and may be adjusted based on feedback and project
> priorities.

This document describes the testing standards, structure, and expectations for
the dynamis repository. All contributors are expected to follow these guidelines
when adding or modifying code.

<details>
  <summary>Table of Contents (click to expand)</summary>
  <p>

1. [Tests](#tests)
   1. [Purpose](#purpose)
   2. [Test Location](#test-location)
   3. [Test Types](#test-types)
      1. [Browser Smoke Test](#browser-smoke-test)
      2. [Mocked Home Assistant](#mocked-home-assistant)
      3. [Integration Tests](#integration-tests)
      4. [What Is Not Tested](#what-is-not-tested)
   4. [Writing Tests](#writing-tests)
      1. [General Principles](#general-principles)
      2. [Naming Conventions](#naming-conventions)
      3. [Test Structure](#test-structure)
   5. [Running Tests](#running-tests)
   6. [Test Coverage](#test-coverage)
   7. [Tests in Pull Requests](#tests-in-pull-requests)
   8. [Linting and Static Analysis](#linting-and-static-analysis)
   9. [Revision History](#revision-history)

  </p>
</details>

## Purpose

Tests are the primary mechanism for verifying that dynamis behaves correctly and
continues to do so as the codebase evolves. A well-tested codebase makes
refactoring safer, bugs easier to catch, and reviews more confident.

Every contribution that changes behavior — whether a new feature or a bugfix —
is expected to include appropriate test coverage.

## Test Location

All tests live in the `tests/` directory at the root of the repository.

```treeview
tests/
├── smoke.cjs                         # Browser smoke test: the card and the editor in Chromium
├── screenshots.cjs                   # Makes the screenshots of README.md in docs/images/
├── helpers/
│   └── mock_hass.cjs                 # Mocked Home Assistant with a simulated battery
└── integration/
    ├── test_schedule.py              # The time schedule, with a simulated battery and clock
    ├── test_sensor_definitions.py    # Every sensor against a fixed list
    ├── test_models.py                # The names of the models
    ├── test_icons.py                 # The icons, also those that follow the state
    ├── test_calculated.py            # The calculated sensors and their texts
    ├── home_assistant.py             # The setup and the sensors in a real Home Assistant
    ├── find_battery.py               # Finding the battery in the network
    ├── check_coverage.py             # Fails when the tests miss a line
    ├── coverage.ini                  # Settings of the coverage
    ├── requirements.txt              # The Python packages for the tests with Home Assistant
    ├── sensors.json                  # The fixed list of the sensors, as they were released
    ├── calculated.json               # The fixed list of the calculated sensors
    ├── mock_battery.py               # Simulated battery with the local API
    └── load.py                       # Loads the integration without Home Assistant
```

## Test Types

### Browser Smoke Test

`tests/smoke.cjs` opens the built card and its visual editor in Chromium with
Playwright (`playwright-core`). Each `test...` function mounts the card with a
configuration and sensor values, reads the result from the Shadow DOM, and
reports one or more checks.

It covers, among others:

- Charging, discharging, and standby: the power that goes in and out.
- The street of today: its houses and names with every hour, the clock that
  changes, and time zones.
- The sun and the moon: the published times and phases, the clouds, places on
  the whole earth, and the best angle of the panels.
- The tiles of the Dashboard with 0 to 5 packs on three widths, the hours of
  today, and the chart that each value opens.
- The header: the buttons of the views, the start view, and the warnings.
- Missing battery packs, missing sensors, and a battery that does not answer.
- The values that stand out and the reasons, the events, and the messages.
- The calculated values, the views API and Help, and the filter.
- The sensors that the card opens: each one belongs to the integration, and the
  data view shows its key.
- The traces: the charts of every part, the energy since midnight, the list of
  the charts, and the sensors that each chart asks for. Also scrolling through
  all parts without a jump of the page, the periods, the steps, the calendar,
  and zooming to the seconds with the mouse, the keyboard, and touch.
- The wall display: its values, the light, the clock, and screens from small to
  large with 0 to 5 packs. A smartphone shows the views.
- The picture of the wall display in both sizes: the grid, the states of the
  bypass, and a year of each vehicle.
- A device on the bypass, with the values of a real battery.
- The power between the sun, the battery, the home, and the grid, with and
  without a smart meter, and a battery without solar inputs.
- The space between the parts and the values of the wall display on many
  screens.
- The real weather: every state of a weather sensor, by day and at night, and a
  card without that sensor.
- The homes of the wall display, the solar panels on their roofs, the routine of
  the home, the lights of the neighbors, the garden in every season, and the
  first and last moment of the holidays.
- The display modes, and the layout on several widths, in English and Dutch.
- The validation of the options, and the error for an option of an older
  version.
- The visual editor: its pages, the search, the keyboard, wrong values, the
  dates of the holidays, and a narrow dialog.

### Mocked Home Assistant

`tests/helpers/mock_hass.cjs` replaces Home Assistant and holds the values of a
simulated battery. Tests never make real network calls.

### Integration Tests

`npm run test:integration` tests the integration with the Python standard
library, without Home Assistant:

- `test_sensor_definitions.py` compares every sensor with `sensors.json`: the
  unique ID, the name, the unit, the classes, the keys, and the texts of the
  states. A difference would cost users their history, so it fails. It also
  checks that every sensor has a name in English and Dutch.
- `test_schedule.py` runs the time schedule with a simulated clock: the rhythm,
  timeouts, errors, empty answers, a slow battery, a battery that is away, a
  battery pack that is added, and the debug log.
- `test_calculated.py` compares the calculated sensors with `calculated.json`,
  and checks every calculation, missing values, and the texts in both languages.
- `test_models.py` finds the model of the battery packs with the total capacity.
- `test_icons.py` checks that every sensor has a fitting icon, and that the icon
  of a status follows its state.

`tests/integration/home_assistant.py` starts a real Home Assistant with a
simulated battery. It adds the integration, and checks the entity ID, the
properties, and the state of every sensor, also after a restart. It also checks
the devices, the names in both languages, the icons, and the decimals, a battery
pack that comes and goes, and that Home Assistant loads the card. It also
changes the settings, the address, and the password, and gives wrong answers,
such as a timeout or no JSON. It takes about seven minutes; the start of the
file lists what it needs. CI runs it too. Run it by hand after a change of the
setup or the sensors.

`tests/integration/find_battery.py` checks if Home Assistant finds a simulated
battery that reports itself with mDNS, and if Dynamis follows a new address. It
also checks which sensors are on in a new installation. It takes about five
minutes, and CI runs it.

Both measure the coverage when `COVERAGE_FILE` is set, and `check_coverage.py`
combines it. Its first lines show the commands.

The integration has complete type annotations. Check them by hand in the same
Python environment, with `mypy` installed:

```bash
mypy --strict --ignore-missing-imports --follow-imports=silent \
  --explicit-package-bases custom_components/dynamis
```

### What Is Not Tested

The tests do not cover a real battery, or a real phone or tablet. A pull request
says clearly what was not verified.

## Writing Tests

### General Principles

- **Test behavior, not implementation**: Write tests that verify _what_ the code
  does, not _how_ it does it internally. This makes tests more resilient to
  refactoring.
- **One assertion per test** (where practical): Keep each test focused on a
  single behavior or outcome. Multiple assertions are acceptable when they
  collectively verify one logical behavior.
- **Test edge cases**: Include tests for empty inputs, null values, boundary
  conditions, and expected failure scenarios.
- **Keep tests independent**: Tests must not depend on the execution order of
  other tests. Each test must set up and tear down its own state.
- **Avoid hardcoded paths**: Use relative paths or temporary directories to
  ensure tests work across different environments.
- **Mock external dependencies**: Do not make real network calls or write to
  production data directories in tests.

### Naming Conventions

Test functions and checks must use descriptive names that clearly communicate
what is being tested and what the expected outcome is.

| Item             | Convention                               | Example                             |
| :--------------- | :--------------------------------------- | :---------------------------------- |
| Test file        | Lowercase, in `tests/`                   | `smoke.cjs`                         |
| Helper file      | Lowercase with underscores               | `mock_hass.cjs`                     |
| Test function    | `test<Topic>` in camel case              | `testPacks`, `testLimits`           |
| Check label      | A plain sentence that states the outcome | `packs: 0 shows the main unit only` |
| Test data helper | Descriptive name in `tests/helpers/`     | `battery` in `mock_hass.cjs`        |

### Test Structure

Follow the **Arrange – Act – Assert** (AAA) pattern for all tests:

```js
async function testExample() {
  // Arrange
  const { browser, page, errors } = await launch({ width: 1100, height: 900 });
  await installMock(page, { view: "traces" });

  // Act
  const charts = await page.evaluate(
    () => window.card.shadowRoot.querySelectorAll(".tc").length
  );

  // Assert
  check("two packs give 47 charts", charts === 47, errors.join(" | "));
  await browser.close();
}
```

- **Arrange**: Launch the page, mount the card or the editor, and set up the
  mock data.
- **Act**: Read or trigger the behavior under test.
- **Assert**: Verify the outcome with `check(label, condition, detail)`.

Register a new `test...` function in the list at the end of `tests/smoke.cjs`.

## Running Tests

```bash
# Install the dev tooling once
npm ci

# Build the card and run the browser smoke test (needs Chromium)
npm run build
npm run test:smoke

# Run only the tests that you name
node tests/smoke.cjs testStreet testSky

# Make the screenshots of README.md again, all or those with this word in their name
node tests/screenshots.cjs
node tests/screenshots.cjs traces

# Run the tests of the integration (needs Python 3.12 or higher)
npm run test:integration

# Use an installed Chromium instead of the Playwright one
CHROMIUM_PATH=/path/to/chromium npm run test:smoke
```

All tests must pass locally before submitting a pull request. Do not rely on CI
to catch test failures that could have been caught locally.

## Test Coverage

Test coverage measures how much of the codebase is exercised by the test suite.
While 100% coverage is not a strict requirement, the following guidelines apply:

- **Core logic**: Aim for **high coverage**. Critical paths must be thoroughly
  tested.
- **Scripts**: Cover the main execution paths and error handling.
- **Examples**: Not required to have automated test coverage, but example
  scripts must be manually verified to work correctly.

The integration is the exception: its tests run every line of every module. That
is more than the quality scale of Home Assistant asks. The job **Test with Home
Assistant** in `smoke_test.yml` measures this, shows it in its summary, and
fails when a line is missing.

Coverage reports should be generated as part of the test run and reviewed during
pull request review for any significant regressions.

> [!IMPORTANT]
>
> Coverage percentage alone is not a reliable measure of test quality. Prefer
> meaningful tests over tests written solely to increase coverage numbers.

## Tests in Pull Requests

When submitting a pull request that changes behavior:

- [ ] Include new or updated tests that cover the changed behavior.
- [ ] Ensure all existing tests continue to pass.
- [ ] Describe how you tested your changes in the pull request template under
      the **Testing** section.

Pull requests that introduce behavioral changes without corresponding tests may
be asked to add coverage before the review is completed.

## Linting and Static Analysis

In addition to functional tests, the following automated quality checks are
considered part of the overall testing posture. Pull requests run
`npm run lint`, the full Super Linter runs on every push to `main`, and the
pre-commit hooks run on your own computer:

| Check                     | Tool                    | Scope                     | Runs on                 |
| :------------------------ | :---------------------- | :------------------------ | :---------------------- |
| Code style and formatting | Prettier                | JS, JSON, Markdown, YAML  | Pull requests, `main`   |
| Terminology               | textlint                | `.md` and `.txt` files    | Pull requests, `main`   |
| Merge conflict markers    | `lint.sh`, Super Linter | All files                 | Pull requests, `main`   |
| Secret detection          | Gitleaks                | All files                 | `main`                  |
| Infrastructure security   | Checkov                 | Workflow and config files | `main`                  |
| Workflow syntax           | actionlint              | `.github/workflows/`      | `main`                  |
| Workflow security         | zizmor                  | `.github/workflows/`      | `main`                  |
| Dependency config         | Renovate validator      | `.github/renovate.json`   | `main`                  |
| Markdown structure        | markdownlint            | `.md` files               | Pre-commit hook (local) |
| YAML validity             | yamllint                | `.yml` / `.yaml` files    | Pre-commit hook (local) |

These checks are configured in
[`.github/super_linter.env`](./../super_linter.env),
[`.github/scripts/lint.sh`](./../scripts/lint.sh),
[`.pre-commit-config.yaml`](../../.pre-commit-config.yaml), and the
corresponding linter config files in `.github/linters/`. The checks that run on
a pull request must pass before it can be merged.

The hook revisions in `.pre-commit-config.yaml` are pinned to a full commit SHA,
with the version in a `# frozen:` comment. Renovate keeps both in sync.

For more details on the linting setup, see
[code_style_and_standards_guides.md](../docs/code_style_and_standards_guides.md#linting).

## Revision History

| Version | Date       | Author        | Changes                                                                               |
| :------ | :--------- | :------------ | :------------------------------------------------------------------------------------ |
| 1.0.0   | 2026-12-27 | Homelab-Alpha | Initial release.                                                                      |
| 1.0.1   | 2026-12-27 | Homelab-Alpha | Correct the scope of textlint: terminology only.                                      |
| 1.1.0   | 2026-12-27 | Homelab-Alpha | Describe the browser smoke test of the card.                                          |
| 1.2.0   | 2026-12-28 | Homelab-Alpha | Add the traces, the calculated values, the API reference, and the display modes.      |
| 1.2.1   | 2026-12-28 | Homelab-Alpha | Add the view Help.                                                                    |
| 1.3.0   | 2026-12-29 | Homelab-Alpha | Add the tests of the integration.                                                     |
| 1.4.0   | 2026-12-29 | Homelab-Alpha | Add the test that finds the battery, and the check of the type annotations.           |
| 1.4.1   | 2026-12-30 | Homelab-Alpha | Add the checks of the devices.                                                        |
| 1.5.0   | 2026-12-30 | Homelab-Alpha | Add the tests of the calculated sensors, the models, the icons, and the card sensors. |
| 1.6.0   | 2026-12-30 | Homelab-Alpha | Run the tests with Home Assistant in CI, and check the coverage of every module.      |
| 1.6.1   | 2026-12-31 | Homelab-Alpha | Add the header with the views, and the options of older versions.                     |
| 1.6.2   | 2026-12-31 | Homelab-Alpha | Add the tiles of the Dashboard.                                                       |
| 1.6.3   | 2026-12-31 | Homelab-Alpha | Add the street, the sun and the moon, and how to run a part of the smoke test.        |
| 1.6.4   | 2026-12-31 | Homelab-Alpha | Add the wall display.                                                                 |
| 1.6.5   | 2026-12-31 | Homelab-Alpha | Add the homes and the holidays.                                                       |
| 1.6.6   | 2026-12-31 | Homelab-Alpha | Add the twelve charts of the traces.                                                  |
| 1.6.7   | 2026-12-31 | Homelab-Alpha | Add the interfaces and the BK1600 of the view API.                                    |
| 1.6.8   | 2026-12-31 | Homelab-Alpha | Add what stands out, the events, and the messages.                                    |
| 1.6.9   | 2026-12-31 | Homelab-Alpha | Add the pages of the visual editor.                                                   |
| 1.6.10  | 2026-12-31 | Homelab-Alpha | Add how to make the screenshots.                                                      |
| 1.7.0   | 2027-01-01 | Homelab-Alpha | Add the weather, the bypass, the vehicles, the grid, and the new order of the traces. |
| 1.8.0   | 2027-01-02 | Homelab-Alpha | Remove the tests of the takeover, and test the setup and a battery pack that goes.    |
| 1.8.1   | 2027-01-02 | Homelab-Alpha | Add the power between the parts, the routine, and the space between the parts.        |
| 1.9.0   | 2027-01-02 | Homelab-Alpha | Check that the tests run every line of the integration.                               |
| 1.9.1   | 2027-01-02 | Homelab-Alpha | Add the password of the battery.                                                      |
