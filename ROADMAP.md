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
      2. [v0.2.0 — Card: Standard and Advanced](#v020--card-standard-and-advanced)
      3. [v0.3.0 — Card: Calculations](#v030--card-calculations)
      4. [v0.4.0 — Card: Limits and Wall Displays](#v040--card-limits-and-wall-displays)
      5. [v0.5.0 — Card: Traces](#v050--card-traces)
      6. [v0.6.0 — Card: Data View](#v060--card-data-view)
      7. [v0.7.0 — Card: API and Help](#v070--card-api-and-help)
      8. [v0.7.1 — Sensors: Reliable Values](#v071--sensors-reliable-values)
      9. [v0.8.0 — Integration](#v080--integration)
      10. [v0.9.0 — Integration: Finding and Logging](#v090--integration-finding-and-logging)
      11. [v0.10.0 — Integration: Devices](#v0100--integration-devices)
      12. [v0.11.0 — Integration: Calculated Values](#v0110--integration-calculated-values)
      13. [v0.12.0 — Integration: Quality Scale](#v0120--integration-quality-scale)
      14. [v0.13.0 — Card: New Dashboard](#v0130--card-new-dashboard)
      15. [No Version Yet — Integration: Debug Test](#no-version-yet--integration-debug-test)
      16. [v1.0.0 — First Stable Release](#v100--first-stable-release)
   4. [Backlog](#backlog)
   5. [Out of Scope](#out-of-scope)
   6. [Contributing to the Roadmap](#contributing-to-the-roadmap)

  </p>
</details>

## Project Vision

Show an Indevolt home battery in one clear dashboard card. The card is readable
at a glance on a phone, a tablet, and a wall display. It is a single file
without dependencies, and it has its own
[design guidelines](./docs/design_guidelines.md), which build on the Apple Human
Interface Guidelines. The sensors read the local API of the battery without
overloading it.

## Current Status

**Phase:** Early development. The sensors, the brand, and the card are ready and
tested with a real battery. Since v0.8.0 they are one integration that reads the
battery with a time schedule. v0.9.0 finds the battery by itself and shows in
the log how the reading goes. v0.10.0 puts the sensors in devices. v0.11.0 adds
the values that the battery does not report. v0.12.0 meets more rules of the
quality scale of Home Assistant. v0.13.0 brings a new dashboard and a new wall
display.

| Area                   | Status      |
| :--------------------- | :---------- |
| Repository and CI      | ✅ Complete |
| Brand                  | ✅ Complete |
| Sensors                | ✅ Complete |
| Card: diagrams         | ✅ Complete |
| Card: traces           | ✅ Complete |
| Card: better data view | ✅ Complete |
| Card: API and help     | ✅ Complete |
| Integration            | 🚧 Testing  |
| Card: new dashboard    | 🚧 Testing  |
| Visual editor          | 🚧 Testing  |
| First stable release   | ⏳ Planned  |

## Milestones

### v0.1.0 — Sensors

**Goal:** Install the sensors from this repository.

- [x] Add the RESTful sensors for the battery, the packs, the solar inputs, and
      the system.
- [x] Add the template sensors that calculate with those values.
- [x] Set the address of the battery in one place.
- [x] Add the register scanner and the API examples.
- [x] Describe the installation in `README.md`.

### v0.2.0 — Card: Standard and Advanced

**Goal:** A first usable card, for daily use and for technical users.

- [x] Brand: logo, icons, and brand guide.
- [x] Standard mode: charge, power, the time that remains, and the totals of
      today.
- [x] Advanced mode, schematic: the solar inputs, the inverter, the battery
      packs, the grid, the AC output, and the bypass.
- [x] Advanced mode, data: every sensor with its API key, and a filter.
- [x] Only the battery packs that are installed.
- [x] Visual editor.
- [x] English and Dutch, in the card and in the editor.
- [x] Tested in Home Assistant on a desktop, a tablet, and a smartphone.
- [x] Tested while a real battery discharges.
- [x] Tested while a real battery charges.
- [x] Installation through the Home Assistant Marketplace.

### v0.3.0 — Card: Calculations

**Goal:** Install less: the card needs only the RESTful sensors.

- [x] The card calculates every value of the template sensors itself, so those
      28 files are gone.
- [x] The averages use the battery packs that are installed.
- [x] Options for the installed solar power and the life of the battery.
- [x] The time that remains uses the real power at the battery, without a fixed
      efficiency.
- [x] Charging, discharging, or standby follows the real power at the battery.

### v0.4.0 — Card: Limits and Wall Displays

**Goal:** Adjust the card to your own battery and screen.

- [x] A calm end time, with the average power of five minutes.
- [x] Own limits for the values that stand out in the data view.
- [x] Larger display modes for a wall display, the same as in Kairos.

### v0.5.0 — Card: Traces

**Goal:** Look back in time.

- [x] Advanced mode, traces: power, solar, charge, cell voltages, and
      temperatures below each other, with one cursor.
- [x] Periods from a day to a year.
- [x] Calendar as in Kairos, and zoom as in Home Assistant.
- [x] Options for the charts as in Kairos.
- [x] Steps from 1 minute to a month, and one zoom for all charts.
- [x] A tile for every chart, with bars and calm lines, and the line of now as
      in Kairos.
- [x] All charts equally high, without the totals of today below them.
- [x] Bars that fill their day or hour, also after zooming in.
- [x] Separate time steps for today and for other days.
- [x] The average, the highest, and the lowest cell voltage and temperature.
- [x] Tested with a real battery on a desktop.
- [x] Tested on a smartphone.

### v0.6.0 — Card: Data View

**Goal:** Improve the data view, and check every key with the documentation of
Indevolt.

This was planned as v0.5.1. That version has only the prereleases `v0.5.1-rc.1`
and `v0.5.1-rc.2`, because the changes became too large for a patch version.
v0.6.0 has everything of those prereleases.

From `v0.5.1-rc.1`:

- [x] Two decimals for the cell voltages, the same as in the traces.
- [x] The battery life left in years, months, and days.
- [x] An API reference with the tested keys, and with the HTTP API, Modbus, and
      MQTT from the documentation of Indevolt.

From `v0.5.1-rc.2`:

- [x] The key of the total solar power in the API reference.
- [x] Documentation that matches the code.

New in v0.6.0:

- [x] Colors that compare the tested keys with the documentation of Indevolt,
      with a button for each color.
- [x] The keys that are only in that documentation, next to the tested keys.
- [x] The operating mode of the solar inputs, and the heating power of pack 5,
      as sensors.
- [x] No errors in the log of Home Assistant when the battery gives an empty
      answer.
- [x] Tested with a real battery.

### v0.7.0 — Card: API and Help

**Goal:** Find a key and the meaning of a word without a search.

- [x] A view **API** with the API reference, which was below the data view.
- [x] A view **Help** that explains the words and the colors of the card, in
      English and Dutch, with a filter.
- [x] No color for eleven keys that are confirmed as correct, with a note in
      **Help**.
- [x] Tested with a real battery.

### v0.7.1 — Sensors: Reliable Values

**Goal:** Sensors that show the right state.

- [x] The right codes for the state and the heating of pack 5, with a note in
      **Help** about the error in the documentation of Indevolt.
- [x] Tested with a real battery.

### v0.8.0 — Integration

**Goal:** One integration with the sensors and the card. It replaces the RESTful
files, reads the battery without timeouts, and keeps every sensor and its
history.

- [x] One request at a time, with at most 30 keys.
- [x] A time schedule: fast values every 5 seconds, normal values every minute,
      and slow values every hour. Each interval is a setting.
- [x] After a timeout the last value stays, and the integration tries again.
- [x] Only the battery packs that are installed.
- [x] The same unique IDs, entity IDs, names, units, and states as the RESTful
      sensors.
- [x] Test next to the RESTful sensors, with temporary names.
- [x] Take over the RESTful sensors with their history.
- [x] Tested in Home Assistant with a simulated battery.
- [x] The right codes for the operating mode of the solar inputs, with a note in
      **Help**.
- [x] The RESTful sensors of a real battery are taken over.
- [x] The card is a part of the integration.
- [x] The RESTful files are gone. The integration takes over their sensors.
- [x] An option that removes the sensors of battery packs that are not
      installed.
- [x] A guide for users who have the RESTful sensors and the card.
- [x] Installed through the Marketplace on a real system.

### v0.9.0 — Integration: Finding and Logging

**Goal:** Easier to set up, and easier to see what goes wrong. The integration
follows the rules of Home Assistant where they do not change the sensors.

- [x] Home Assistant finds the battery, so nobody has to fill in an address.
- [x] Follow the battery to a new address, when the old one does not answer.
- [x] Logging at every level, from `CRITICAL` to `TRACE`, without the address
      and the serial numbers.
- [x] The sensors become unavailable when the time schedule stops.
- [x] A category and more facts in the manifest.
- [x] A list that compares the integration with the
      [quality scale](./custom_components/dynamis/quality_scale.yaml) of Home
      Assistant.
- [x] Complete type annotations, and tests of the settings and of wrong answers.
- [x] Documentation about removing Dynamis, automations, known limitations, and
      troubleshooting.
- [x] A new slogan.
- [x] Tested in Home Assistant with a simulated battery.
- [ ] Home Assistant finds a real battery.

### v0.10.0 — Integration: Devices

**Goal:** Every sensor belongs to a device with its model, serial number, and
firmware, as in other integrations of Home Assistant.

- [x] A device for the system, the master battery, each battery pack, the
      inverter, the grid with the P1 meter, the AC input and output, the bypass,
      the solar total, and each solar input.
- [x] The model, the firmware, and the MAC address, from the battery itself.
- [x] The model of the battery packs, from the total capacity.
- [x] The facts about the hardware, the health, and the settings under
      **Diagnostic**, and the button **Refresh all values** under
      **Configuration**.
- [x] The same entity IDs, history, and statistics.
- [x] The charge of a device is the charge, and not the reserve or the depth of
      discharge.
- [x] Tested in Home Assistant with a simulated battery, also as an update from
      v0.9.0-rc.1.
- [x] Tested with a real battery.
- [ ] Decide if the devices and the sensors get other names, such as
      `Master Battery SoC`.

### v0.11.0 — Integration: Calculated Values

**Goal:** The values that the battery does not report are sensors too, each at
the device that it is about. They get a history, and automations can use them.

- [x] Show an example of the devices and the names, and decide on it before the
      work starts.
- [x] The system: the power while the battery charges and discharges, the time
      that remains, the moment at which the battery is full or at the reserve,
      the usable energy, the conversion loss, the efficiency, the round trip of
      the AC and of the DC, and the lifespan.
- [x] The master battery and each battery pack: the power.
- [x] Solar: the power, and the performance of the panels.
- [x] The texts are in English and Dutch, with a setting for the language.
- [x] Only the battery packs that are installed count, from none to five.
- [x] Settings for the installed power of the panels on each solar input, and
      for the number of charge cycles.
- [x] Template sensors with the same unique IDs can be taken over, so their
      entity IDs and history stay.
- [x] The card and the sensors show the same values.
- [x] No extra requests to the battery.
- [x] Icons that fit each sensor, and that follow the state of a status.
- [x] Two decimals for the voltages of the batteries and their cells.
- [x] The two times that the battery reports itself are gone, because the
      calculated time replaces them.
- [x] Tested in Home Assistant with a simulated battery.
- [x] Tested with a real battery.

### v0.12.0 — Integration: Quality Scale

**Goal:** Meet the open rules of the
[quality scale](./custom_components/dynamis/quality_scale.yaml) of Home
Assistant.

- [x] Run the tests with Home Assistant in CI, also those of the setup
      (`config-flow-test-coverage`).
- [x] Measure the coverage again, with the devices and the calculated sensors,
      and check it in CI (`test-coverage`).
- [x] Names of the sensors that belong to their device (`has-entity-name`), and
      that are in English and Dutch (`entity-translations`).
- [x] A device class for the apparent power, the reactive power, the power
      factor, the capacity, the times, and the sensors with a fixed list of
      states (`entity-device-class`).
- [x] Decide which sensors are off by default (`entity-disabled-by-default`).
- [x] The entity IDs and the history of the sensors stay the same.
- [x] Tested in Home Assistant with a simulated battery, also as an update from
      v0.11.0.
- [x] Decide on the icons in `icons.json` (`icon-translations`). They stay in
      the code, because `icons.json` accepts only states in lowercase, and the
      states do not change. This rule stays open.
- [ ] Tested with a real battery.

### v0.13.0 — Card: New Dashboard

**Goal:** One calm dashboard that shows everything, in place of the modes
Standard and Advanced, and a wall display with its own design.

- [x] Design the new dashboard and the wall display, and decide on them before
      the work starts.
- [x] Own design guidelines for Dynamis.
- [x] The views Dashboard and Traces. Data, API, and Help are extra views, off
      by default.
- [x] Dashboard: a street with a house for each hour, that shows the charge of
      today and yesterday, with the sun, the moon, and the clouds.
- [x] Dashboard: tiles for the power, every battery pack, the solar inputs, the
      energy of today, and the life of the battery.
- [x] Wall display (`kiosk`): the battery and the home in three dimensions, with
      light in the direction of the power.
- [x] Wall display: a choice of homes, each with its own electric vehicle, and
      decorations on holidays.
- [x] Wall display: everything in proportion, the states of the bypass, and a
      choice of the grid.
- [x] Wall display: the way of the power between the sun, the battery, the home,
      and the grid, with a smart meter, and the inverters of other solar panels.
- [x] Wall display: a routine for the lights of the home.
- [x] The real weather from a weather sensor of Home Assistant.
- [x] Traces: a chart for every value, with a list to choose from, and a zoom to
      the seconds.
- [x] A list of what stands out and why, and clear messages when something is
      wrong.
- [x] A visual editor with pages and a search field.
- [x] A breaking change: nothing of a version before v0.13.0 is supported. The
      integration does not take over old sensors any more, and the card refuses
      old options.
- [x] The DoD sensor of the main unit is off by default in a new installation,
      because the battery always reports 0%.
- [x] The system efficiency counts the power to the home while the battery
      charges.
- [ ] Tested with a real battery, on a smartphone, and on a real wall display.

### No Version Yet — Integration: Debug Test

**Goal:** Know how the integration reads a real battery during a whole day and
night. No release waits for this test.

- [ ] Run Home Assistant for 24 hours with debug logging on, and without a
      restart.
- [ ] Check the log and the diagnostics for failures, timeouts, and unknown
      codes.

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

- Control the battery with the integration and the card, such as the LED
  indicator and the bypass socket.
- Review the explanations in **Help** again: are they correct, clear, and
  complete?
- Find the keys for the AC input and the AC output of today, and add a sensor
  for each.
- Support HTTP Digest, the protocol of the local API with a password.
- Support HTTPS when the battery has it. Indevolt writes in its
  [documentation](https://docs.indevolt.com/docs/hardware/open-data/http) that
  it comes soon.

## Out of Scope

The following are explicitly **not** planned for this project:

- Batteries of Indevolt of generation 1, such as the BK1600.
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
