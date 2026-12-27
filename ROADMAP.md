# Roadmap

This document outlines the planned direction, current focus areas, and long-term
goals for **dynamis**. It is a living document and is updated as priorities
shift or new milestones are defined.

> [!IMPORTANT]
>
> This roadmap reflects the current intentions of the maintainers and is subject
> to change based on community feedback, new requirements, and project
> priorities. Items listed here are not guaranteed to be implemented or released
> on any specific timeline.

<details>
  <summary>Table of Contents (click to expand)</summary>
  <p>

1. [Roadmap](#roadmap)
   1. [Project Vision](#project-vision)
   2. [Current Status](#current-status)
   3. [Milestones](#milestones)
      1. [v0.1.0 — Sensors](#v010--sensors)
      2. [v0.2.0 — Card: Overview and Battery Packs](#v020--card-overview-and-battery-packs)
      3. [v0.3.0 — Card: Solar](#v030--card-solar)
      4. [v0.4.0 — Card: History](#v040--card-history)
      5. [v1.0.0 — First Stable Release](#v100--first-stable-release)
   4. [Backlog](#backlog)
   5. [Out of Scope](#out-of-scope)
   6. [Contributing to the Roadmap](#contributing-to-the-roadmap)

  </p>
</details>

## Project Vision

Show an Indevolt home battery in one clear dashboard card. The card is readable
at a glance on a phone, a tablet, and a wall display. It is a single file
without dependencies, and it follows the Apple Human Interface Guidelines. The
sensors read the local API of the battery without overloading it.

## Current Status

**Phase:** Early development. The sensors and the brand are ready; the card is
not in the repository yet.

| Area                 | Status      |
| :------------------- | :---------- |
| Repository and CI    | ✅ Complete |
| Brand                | ✅ Complete |
| Sensors              | ✅ Complete |
| Card                 | ⏳ Planned  |
| Visual editor        | ⏳ Planned  |
| First stable release | ⏳ Planned  |

## Milestones

### v0.1.0 — Sensors

**Goal:** Install the sensors from this repository.

- [x] Add the RESTful sensors for the battery, the packs, the solar inputs, and
      the system.
- [x] Add the template sensors that calculate with those values.
- [x] Set the address of the battery in one place.
- [x] Add the register scanner and the API examples.
- [x] Describe the installation in `README.md`.

### v0.2.0 — Card: Overview and Battery Packs

**Goal:** A first usable card.

- [x] Brand: logo, icons, and brand guide.
- [ ] Overview: charge, power, and the time that remains.
- [ ] Battery packs: only the packs that are installed.
- [ ] Visual editor.
- [ ] English and Dutch, in the card and in the editor.
- [ ] Installation through the Home Assistant Marketplace.

### v0.3.0 — Card: Solar

**Goal:** Show the four solar inputs.

- [ ] Power, voltage, current, and temperature for each input.

### v0.4.0 — Card: History

**Goal:** Look back in time.

- [ ] Charts per day, week, month, and year.
- [ ] Calendar and zoom.

### v1.0.0 — First Stable Release

**Goal:** Complete, documented, and tested on real devices.

- [ ] All known bugs resolved.
- [ ] Documentation complete and reviewed.
- [ ] No open security advisories.
- [ ] Open for contributions.

## Backlog

The following items are under consideration but not yet scheduled for a specific
milestone. Community feedback on priority is welcome via
[GitHub Discussions](https://github.com/homelab-alpha/dynamis/discussions/categories/feature-request).

- Control the battery from the card, such as the LED indicator and the bypass
  socket.
- Find the missing keys of the sensors that are commented out.
- Calculate the averages with the battery packs that are installed.

## Out of Scope

The following are explicitly **not** planned for this project:

- A Home Assistant integration. Home Assistant already has an official Indevolt
  integration.
- Batteries of other brands.

## Contributing to the Roadmap

We welcome input on the project's direction. To suggest a new feature or change
a priority:

1. Check the
   [existing feature requests](https://github.com/homelab-alpha/dynamis/discussions/categories/feature-request)
   to avoid duplicates.
2. Open a new discussion in the Feature Request category.
3. Provide a clear problem statement and proposed solution.

Accepted proposals may be added to the backlog or a future milestone at the
maintainers' discretion. See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines
on how to contribute an implementation.
