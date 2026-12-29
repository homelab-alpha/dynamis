# CLAUDE.md

Instructions for Claude Code in this repository. Read this file at the start of
every session. Keep it short and update it when a rule changes.

## Project

dynamis: A Home Assistant dashboard card and sensors for Indevolt home
batteries.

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
npm run build                   # build dist/dynamis_card.js from src/
npm run build:check             # fail when dist/ does not match src/
npm run test:smoke              # browser test of dist/; needs Chromium
npm run test:integration        # tests of the integration; needs Python and yq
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

- The repository holds the dashboard card (`src/`) and its sensors for an
  Indevolt home battery: RESTful files (`config/`), and the integration that
  will replace them (`custom_components/dynamis/`). `ROADMAP.md` lists the
  versions.
- A sensor of the integration has the same `unique_id`, entity ID, name, unit,
  classes, icon, and states as its RESTful sensor, otherwise users lose their
  history. Change both together. The integration sends one request at a time.
- `schedule.py`, `battery.py`, `values.py`, and `sensor_definitions.py` do not
  import Home Assistant, so `npm run test:integration` runs without it. Run
  `tests/integration/home_assistant.py` by hand after a change of the setup, the
  sensors, or the takeover.
- Home Assistant 2026.12 uses `probatio` for schemas, not `voluptuous`.
- Keep the `name` and `unique_id` of a sensor the same. The card, dashboards,
  automations, and the history depend on them.
- The API of the battery accepts at most 60 keys in one request. Keep the four
  requests in `config/rest/indevolt-api/` separate.
- The address of the battery comes from `!secret "indevolt_api_resource"`. Never
  commit a real address or serial number.
- `availability` in a sensor starts with `value_json is defined and`. Without
  it, Home Assistant logs an error for every sensor when the battery gives an
  empty answer.
- Test a change of the sensors in Home Assistant with a mocked API, and say
  clearly what was not tested with a real battery.
- `src/` holds the card as plain scripts without `import` or `export`; they
  share one scope. `src/build_order.txt` lists every file once, in load order.
  Never edit `dist/dynamis_card.js` by hand: edit `src/`, run `npm run build`,
  and commit both. The card has no runtime dependencies.
- The design follows `docs/design_guidelines.md`, the same rules as the Kairos
  card. Read it before every UI change.
- A new option needs a default (`src/core/shared.js`), a row (`form.js`), a
  label and a hint in English and Dutch, validation in `setConfig`, a line in
  the header comment (`src/core/base.js`), a row in `README.md`, and a test.
- On a `dev/v<major>.<minor>.<patch>/...` branch `DYNAMIS_VERSION`
  (`src/core/base.js`) has a fourth number that every update raises (`0.2.0.1`).
  The integration has its own version in `manifest.json`, with the same rule.
  Set the final version before the merge; the Release Manager sets it for a
  release.
- `src/core/api_reference.js` holds the numbers in the documentation of Indevolt
  (HTTP API, Modbus, and MQTT), only for the view API. Read the documentation
  twice before you change a number. The tested keys come from
  `src/core/shared.js`.
- `src/core/help.js` holds the words of the view Help. A new word on the card
  that is not plain language needs a row there, and an explanation in English
  and Dutch.
- The battery does not report averages, efficiencies, and the time that remains.
  The card calculates them itself (`src/card/calculate.js`). Do not add template
  sensors for them.
- The traces read `recorder/statistics_during_period` (`src/card/history.js`),
  not the states. A sensor in the traces needs a `state_class`. Only steps of 1
  minute read the states, with `history/history_during_period`.
- Update a part of the card with `dynamisPatch`, not with `innerHTML`: that
  makes the page jump to the top in WebKit (Safari and the app on iPhone and
  iPad).
- In the card, hide what an installation does not have, such as battery packs
  that are not installed. Serial numbers show only with `show_serials`.
- The battery reports charging as a negative power.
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
