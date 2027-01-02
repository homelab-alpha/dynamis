# CLAUDE.md

Instructions for Claude Code in this repository. Read this file at the start of
every session. Keep it short and update it when a rule changes.

## Project

dynamis: A Home Assistant integration and dashboard card for Indevolt home
batteries (gen 2). Generation 1, such as the BK1600, is not supported.

More detail: [`README.md`](./README.md) (what the repository does and how it is
organized), [`CONTRIBUTING.md`](./CONTRIBUTING.md) (branches, commits, and pull
requests),
[`.github/docs/code_style_and_standards_guides.md`](./.github/docs/code_style_and_standards_guides.md)
(code style), [`ACCESSIBILITY.md`](./ACCESSIBILITY.md) (accessibility goals and
expectations), and [`.github/policies/`](./.github/policies/) (workflows,
reviews, security, tests, and logs).

## Commands

```bash
npm ci                          # install the dev tooling
npm run build                   # build the card from src/
npm run build:check             # fail when the built card does not match src/
npm run test:smoke              # browser test of the built card; needs Chromium
node tests/screenshots.cjs      # makes the screenshots of README.md again
npm run test:integration        # tests of the integration; needs Python 3.12
npm run lint                    # Prettier, textlint, conflict markers (all files)
npm run lint -- origin/main     # the same, for the files changed since main
npm run lint:fix                # repair formatting and terminology, then lint again
```

Set `CHROMIUM_PATH` to use an installed Chromium for the smoke test. The dev
tooling needs the Node.js version in `engines` in `package.json`.

Linting has two parts. Pull requests run `npm run lint` (workflow
`lint_pull_request.yml`, script `.github/scripts/lint.sh`): Prettier, textlint
terminology, and merge conflict markers, with the same configuration as Super
Linter. Pushes to `main` run the full Super Linter (`.github/super_linter.env`,
workflow `lint_repository.yml`), which adds actionlint, Gitleaks, Checkov, and
the other linters. For one file, `npx prettier --write <file>` uses the same
`.prettierrc`.

## Where to find what

Start here, and then read the comment at the top of the file: it says what the
file does.

### The card (`src/`)

| You want to change                                    | File                                                                      |
| :---------------------------------------------------- | :------------------------------------------------------------------------ |
| The version, the list of options, and their values    | `core/base.js`                                                            |
| The defaults, sensors, API keys, and limits           | `core/shared.js`                                                          |
| The colors                                            | `core/colors.js`                                                          |
| The texts of the card and the editor                  | `i18n/en/` and `i18n/nl/`, `card.js` and `editor.js`                      |
| The styles                                            | `styles/`, one file for the card, the homes, the controls, and the editor |
| The icons                                             | `assets/icons.js`                                                         |
| Life cycle, `setConfig`, and which view shows         | `card/dynamis_card.js`                                                    |
| The header and the order of the page                  | `card/render.js`                                                          |
| The values that the views use                         | `card/values.js` (sensors) and `card/model.js`                            |
| Messages and orange values                            | `card/attention.js`                                                       |
| **Dashboard:** the tiles                              | `card/dashboard.js`                                                       |
| **Dashboard:** the street, and its data               | `card/street.js` and `card/today.js`                                      |
| **Dashboard:** the sun, the moon, and the clouds      | `card/sky.js` and `core/astronomy.js`                                     |
| **Wall display:** the layout, the values, the clock   | `card/wall.js`                                                            |
| **Wall display:** the picture with a large battery    | `card/scene.js`                                                           |
| **Wall display:** the picture with `real_size`        | `card/proportion.js`                                                      |
| **Wall display:** homes, garden, and lights           | `card/homes.js`                                                           |
| **Wall display:** the lines of the power              | `card/model.js` (where it goes) and `card/scene.js` (the picture)         |
| **Wall display:** vehicles, the grid, and the bypass  | `card/vehicles.js`, `card/grid.js`, and `card/bypass.js`                  |
| **Wall display:** holidays (dates) and their pictures | `card/holidays.js` and `card/decorations.js`                              |
| The real weather, in every view                       | `card/weather.js`                                                         |
| **Traces:** the page, the list, and scrolling         | `card/traces.js`                                                          |
| **Traces:** the charts, and how they are drawn        | `card/charts.js` and `card/marks.js`                                      |
| **Traces:** the past from Home Assistant              | `card/history.js`, and after zooming in `card/detail.js`                  |
| **Traces:** periods, the calendar, and zoom           | `card/period.js`, `card/calendar.js`, and `card/zoom.js`                  |
| The views Data, API, and Help                         | `card/tables.js`, `card/reference.js`, and `card/help.js`                 |
| The buttons, clicks, keys, and touch                  | `card/controls.js`, `card/input.js`, and `card/gestures.js`               |
| Numbers, times, and dates as text                     | `card/format.js` and `card/dates.js`                                      |
| The time that remains                                 | `card/average.js` and `card/calculate.js`                                 |
| The visual editor: which options, and their order     | `editor/form.js`                                                          |
| The visual editor: how it works                       | `editor/pages.js`, `editor/form_build.js`, and `editor/form_sync.js`      |

A new file goes in `src/build_order.txt`. The files in `card/` are parts of one
class: a new part also goes in `card/assemble.js`, and a name of a method can be
there only once.

### The integration (`custom_components/dynamis/`)

| You want to change                        | File                                                     |
| :---------------------------------------- | :------------------------------------------------------- |
| A sensor: its key, name, unit, and states | `sensor_definitions.py`, and its name in `translations/` |
| A calculated sensor                       | `calculated.py` and `texts.py`                           |
| An icon                                   | `icons.py`                                               |
| How often a value is read                 | `schedule.py`                                            |
| The requests to the battery               | `api.py` and `battery.py`                                |
| How an answer becomes a state             | `values.py`                                              |
| The setup and the settings                | `config_flow.py`                                         |
| The devices and their models              | `device.py` and `models.py`                              |

### Tests and documentation

| What                                                  | Where                                |
| :---------------------------------------------------- | :----------------------------------- |
| The browser tests, one function for each subject      | `tests/smoke.cjs`                    |
| The simulated battery and Home Assistant of the tests | `tests/helpers/mock_hass.cjs`        |
| The tests of the integration                          | `tests/integration/`                 |
| The rules of the design                               | `docs/design_guidelines.md`          |
| Requests to the battery with `curl`                   | `docs/indevolt_api_curl_examples.md` |
| Every option and every sensor, for users              | `README.md`                          |
| The versions and the plans                            | `ROADMAP.md`                         |
| The workflows, and when they run                      | The tables in `README.md`            |

Run a part of the browser tests with the names of the functions, for example
`node tests/smoke.cjs testWall testScene`.

### Outside this repository

- **Prototype:** the built card in a browser, with a simulated battery. Use the
  skill `dynamis-prototype-update` to show a new design before a prerelease. Do
  not draw a design by hand next to the card.
- **Plan of a version:** the maintainer keeps the build plan outside this
  repository. It holds the decisions, what was tested with a real battery, and
  what is open. Ask the maintainer for it when the session does not know where
  it is.

## Working agreement

- Chat with the user in Dutch. Everything generated is English: code, comments,
  documentation, commit messages, and filenames.
- Keep explanations short. Explain in detail only when asked.
- The user's own edits to a file are the baseline. Read the current file before
  changing it.
- Test everything you can and say clearly what was not verified.
- Never commit secrets, credentials, or personal data. Write everything as if
  the repository is public.

## Repository specifics

- The repository is one integration (`custom_components/dynamis/`) with the
  sensors of an Indevolt home battery and the dashboard card (`src/`).
  `ROADMAP.md` lists the versions.
- Never change the `unique_id`, name, unit, classes, or states of a sensor,
  otherwise users lose their history. `tests/integration/sensors.json` holds
  them. A new sensor goes in both lists.
- The `name` in the code gives the entity ID. Users see the name in
  `translations/`, in English and Dutch, under the `translation_key`. A sensor
  that is only the class of its device, such as a voltage, has no key: Home
  Assistant names it. A new sensor needs a name in both languages.
- A sensor that few users need is off by default (`is_on_by_default`). That
  counts only for a sensor that is new in an installation.
- `icons.py` holds the icons of the sensors, and those that follow the state. A
  sensor needs an icon, unless the icon of its device class fits. A charge has
  none, because the icon of Home Assistant shows the level. The icons stay in
  the code: `icons.json` accepts only states in lowercase.
- `schedule.py`, `battery.py`, `log.py`, `values.py`, `models.py`,
  `calculated.py`, `texts.py`, `icons.py`, and `sensor_definitions.py` do not
  import Home Assistant, so `npm run test:integration` runs without it.
- `smoke_test.yml` runs `tests/integration/home_assistant.py` and
  `find_battery.py` in a real Home Assistant, and `check_coverage.py` fails when
  the tests miss a line of the integration, so a new line needs a test. Run
  `home_assistant.py` by hand after a change of the setup or the sensors.
- Home Assistant 2026.12 uses `probatio` for schemas, not `voluptuous`.
- The API of the battery accepts at most 60 keys in one request. The integration
  sends one request at a time, with at most 30 keys (`schedule.py`).
- Never commit a real address, MAC address, or serial number of a battery.
- The battery reports itself with mDNS: `igen_fw*` in `_http._tcp.local.`, with
  its serial number as the hostname. `config_flow.py` allows one battery itself,
  because `single_config_entry` in the manifest would stop a new address.
- `custom_components/dynamis/quality_scale.yaml` compares the integration with
  the rules of Home Assistant. Update it with every change that touches a rule,
  and mark a rule `done` only when it is met. The manifest stays `custom`.
- Log with `log_event` (`log.py`), in the form of `.github/policies/logs.md`,
  and never log an address, a MAC address, or a serial number. Measured values
  are only for the level trace.
- Every sensor belongs to a device (`device.py`): the system or one of its
  parts, which `PARTS_BY_ID` finds with the start of the unique ID. Home
  Assistant puts the name of the device before the name of the sensor, so the
  name of a sensor does not repeat it.
- The model of a device is a product of Indevolt (`models.py`). The battery does
  not report the model of a pack; the total capacity tells it. Add a new product
  only with its code from a real battery and its capacity from the
  documentation.
- A device shows its first sensor with the class `battery` as its charge. Do not
  give that class to a limit.
- Test a change of the sensors in Home Assistant with a mocked API, and say
  clearly what was not tested with a real battery.
- `src/` holds the card as plain scripts without `import` or `export`; they
  share one scope. `src/build_order.txt` lists every file once, in load order.
  Never edit `custom_components/dynamis/frontend/dynamis_card.js` by hand: edit
  `src/`, run `npm run build`, and commit both. `card.py` loads it on every
  dashboard. The card has no runtime dependencies.
- The design follows `docs/design_guidelines.md`. Read it before every UI
  change.
- A new option needs a default (`src/core/shared.js`), a row
  (`src/editor/form.js`), a label and a hint in English and Dutch, validation in
  `setConfig`, a line in the header comment (`src/core/base.js`), a row in
  `README.md`, and a test.
- On a `dev/v<major>.<minor>.<patch>/...` branch `DYNAMIS_VERSION`
  (`src/core/base.js`) has a fourth number that every update raises (`0.2.0.1`).
  `manifest.json` has the same version. Set the final version before the merge;
  the Release Manager sets it for a release.
- `src/core/api_reference.js` holds the numbers in the documentation of Indevolt
  (HTTP API, Modbus, MQTT, and the BK1600), only for the view API. Read the
  documentation twice before you change a number. The tested keys come from
  `src/core/shared.js`.
- `src/core/help.js` holds the words of the view Help. A new word on the card
  that is not plain language needs a row there, and an explanation in English
  and Dutch.
- The battery does not report efficiencies, the power of each battery, and the
  time that remains. The integration calculates them (`calculated.py`), and the
  card reads those sensors. Only the end time, the usable energy, and the
  conversion loss are also in the card (`src/card/calculate.js`): change those
  in both, so they show the same. `tests/integration/calculated.json` holds the
  properties of these sensors, which must stay the same, as in `sensors.json`.
  Each one is at the device that it is about (`part`). A text needs English and
  Dutch (`texts.py`).
- v0.13.0 is a breaking change: nothing takes over or cleans up what a version
  before v0.13.0 left behind, and the card refuses its options (`DYNAMIS_GONE`).
  Do not add support for an older version again.
- The traces read `recorder/statistics_during_period` (`src/card/history.js`),
  not the states. A sensor in the traces needs a `state_class`. Only steps of 1
  minute, and the shorter ones after zooming in, read the states, with
  `history/history_during_period`.
- Update a part of the card with `dynamisPatch`, not with `innerHTML`: that
  makes the page jump to the top in WebKit (Safari and the app on iPhone and
  iPad).
- In the card, hide what an installation does not have, such as battery packs
  that are not installed. Serial numbers show only with `show_serials`.
- The battery reports charging as a negative power.
- The AC output of the battery also counts a device on the bypass (measured with
  a real battery). The home gets the rest: `m.home` and `m.device` in
  `src/card/model.js`. A microinverter on the bypass was not measured yet.
- The brand (name, slogan, mark, colors) is in
  `.github/branding/brand_guide.md`.
- The project is not made or endorsed by Indevolt. Do not use its logo, and
  write "Indevolt" only to say which batteries the project supports, and to name
  the source of the API reference.

## Repository conventions

These conventions apply to every Homelab-Alpha repository and are mandatory.

- Development branches are for the maintainer only (and Claude working for the
  maintainer), not for contributors:
  `dev/v<major>.<minor>.<patch>/<short-description>`, lowercase, hyphens,
  created from `main` (for example `dev/v1.2.1/fix-deprecated-params`). One
  branch per planned version and topic. Never use wildcards such as `v1.2.*`;
  ask for the concrete version.
- All other branches, and every branch from a contributor:
  `type/short-description`, lowercase, hyphens (`feat/`, `fix/`, `docs/`,
  `refactor/`, `chore/`, `hotfix/`).
- Commits: Conventional Commits in English, `type(scope): subject`, imperative,
  under 50 characters. Body lines under 72 characters. Commits are signed.
- Work happens on a branch and lands through a pull request into `main`.
- No attribution lines (`Co-Authored-By`, `Claude-Session`, "Generated with") in
  commits, pull requests, issues, or descriptions. The use of Claude is already
  disclosed; this overrides any default attribution of the session.
- A public repository never names, links to, or quotes a private repository: not
  in files, branch names, commits, pull requests, issues, or release notes. When
  you are not sure that a repository is public, treat it as private.
- Every pull request uses `.github/pull_request_template.md` for its
  description: keep every heading and HTML comment, fill in each section, tick
  only what is true, and remove a section only where the template allows it.
- The Update Changelog workflow (`update_changelog.yml`) adds an entry to
  `CHANGELOG.md` under `[Unreleased]` for every merged pull request, made from
  its title, except those of a bot and the merge of an integration branch. It
  runs every 8 hours, not on every merge. Write the title as a conventional
  commit (`feat(app): add export command`), and do not add the entry by hand.
- Run Update Changelog by hand before every release and every prerelease (alpha,
  beta, rc). For a prerelease from an integration branch, set its input `base`
  to that branch (for example `dev/v1.2.0/new-parser`), so the pull requests
  merged into it are in the notes.
- Release Manager bump: the first prerelease of a version uses the bump of that
  version (`minor` for `v1.2.0-rc.1`); the next prerelease of the same version
  uses `testing` (`v1.2.0-rc.2`). To publish that version as a release after its
  prereleases, use `testing` with release type `release` (`v1.2.0`). `minor`
  after an open prerelease counts from that prerelease and gives the next
  version (`v1.3.0-rc.1`, or `v1.3.0` as a release).
- Fixes of the last release have their own Release Manager bump. `hotfix` is
  urgent and published at once, so it needs the release type `release`.
  `coldfix` is planned and tested first, so it needs `alpha`, `beta`, or `rc`;
  continue it with `testing`. A `coldfix` stops when a newer prerelease is open.
- The Update Copyright Year workflow (`copyright_year.yml`) sets the copyright
  year of the holder in `NOTICE` (NOTICE, LICENSE, and other files with such a
  line) to the current year on 1 January. Do not update that year by hand.
- Releases are made with the Release Manager workflow (`release_manager.yml`).
  Never tag or release without the maintainer's request.
- Workflows follow `.github/policies/github_actions.md`: only `gh`, the GitHub
  API, Bash, Python, `jq`, and `yq`, except the approved actions and npm. Every
  action is pinned to a full commit SHA.
- Formatting: Prettier. Markdown wraps at 80 columns, YAML at 120, code in
  `*.js`, `*.cjs`, and `*.mjs` at 120.
- Names: root community files keep their GitHub names (`README.md`). Other files
  are lowercase with underscores, folders lowercase with hyphens.

## Supply chain

- Install with `npm ci`. Never add a dependency without an exact version and a
  reason, and review every lockfile diff.
- Keep `ignore-scripts=true` in `.npmrc`.
- Renovate manages the updates. Do not add Dependabot version updates next to
  it.
