<!-- markdownlint-disable MD041 -->

<p align="center">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset=".github/branding/logo_dark.svg"
    />
    <img
      src=".github/branding/logo_light.svg"
      alt="Dynamis"
      height="100"
    />
  </picture>
</p>

[![Super Linter](https://github.com/homelab-alpha/dynamis/raw/badges/super_linter.svg)](https://github.com/homelab-alpha/dynamis/actions/workflows/lint_repository.yml)
[![CodeQL](https://github.com/homelab-alpha/dynamis/raw/badges/codeql.svg)](https://github.com/homelab-alpha/dynamis/actions/workflows/codeql.yml)
[![Last commit](https://github.com/homelab-alpha/dynamis/raw/badges/last_commit.svg)](https://github.com/homelab-alpha/dynamis/commits/main/)
[![Repo size](https://github.com/homelab-alpha/dynamis/raw/badges/repo_size.svg)](https://github.com/homelab-alpha/dynamis/tree/main)
[![Changelog: Keep a Changelog 1.1.0](https://github.com/homelab-alpha/dynamis/raw/badges/changelog.svg)](https://github.com/homelab-alpha/dynamis/blob/main/CHANGELOG.md)
[![Contributor Covenant: 3.0](https://github.com/homelab-alpha/dynamis/raw/badges/contributor_covenant.svg)](https://github.com/homelab-alpha/dynamis/blob/main/CODE_OF_CONDUCT.md)
[![Conventional Commits: 1.0.0](https://github.com/homelab-alpha/dynamis/raw/badges/conventional_commits.svg)](https://conventionalcommits.org)
[![Semantic Versioning: 2.0.0](https://github.com/homelab-alpha/dynamis/raw/badges/semver.svg)](https://semver.org/spec/v2.0.0.html)
[![License](https://github.com/homelab-alpha/dynamis/raw/badges/license.svg)](https://github.com/homelab-alpha/dynamis/blob/main/LICENSE)

# dynamis

A Home Assistant integration and dashboard card for Indevolt home batteries (gen
2).

<details>
  <summary>Table of Contents (click to expand)</summary>
  <p>

1. [dynamis](#dynamis)
   1. [Description](#description)
   2. [Screenshots](#screenshots)
      1. [Desktop](#desktop)
      2. [Wall tablet](#wall-tablet)
      3. [Smartphone](#smartphone)
      4. [Visual editor](#visual-editor)
   3. [Project Status](#project-status)
   4. [Getting Started](#getting-started)
      1. [Requirements](#requirements)
      2. [Install Dynamis](#install-dynamis)
      3. [Reload the Browser](#reload-the-browser)
      4. [Upgrade from v0.12.0 or Earlier](#upgrade-from-v0120-or-earlier)
      5. [Upgrade from v0.7.1 or Earlier](#upgrade-from-v071-or-earlier)
      6. [Take Over the Template Sensors](#take-over-the-template-sensors)
      7. [Adjust Dynamis to Your System](#adjust-dynamis-to-your-system)
      8. [Remove Dynamis](#remove-dynamis)
   5. [Card](#card)
      1. [Views](#views)
      2. [API Reference](#api-reference)
      3. [Traces](#traces)
      4. [Wall Display](#wall-display)
      5. [Options](#options)
      6. [Calculated Values](#calculated-values)
      7. [Values That Stand Out](#values-that-stand-out)
   6. [Sensors](#sensors)
      1. [Time Schedule](#time-schedule)
      2. [Values to Know](#values-to-know)
      3. [Devices](#devices)
      4. [Calculated Sensors](#calculated-sensors)
      5. [Battery Packs](#battery-packs)
      6. [Automations](#automations)
      7. [Known Limitations](#known-limitations)
      8. [Troubleshooting](#troubleshooting)
      9. [Debug Logging](#debug-logging)
   7. [Register Scanner](#register-scanner)
   8. [Development](#development)
   9. [Project Structure](#project-structure)
   10. [CI/CD and Automation](#cicd-and-automation)
       1. [Workflows](#workflows)
       2. [Linting](#linting)
       3. [Dependency Management](#dependency-management)
   11. [Policies and Standards](#policies-and-standards)
   12. [Working with Claude](#working-with-claude)
   13. [Known Issues](#known-issues)
       1. [Currently Being Addressed](#currently-being-addressed)
   14. [Contributing](#contributing)
   15. [Support](#support)
   16. [Accessibility](#accessibility)
   17. [Security](#security)
   18. [Roadmap](#roadmap)
   19. [License](#license)

  </p>
</details>

## Description

**Dynamis** brings an Indevolt home battery into Home Assistant. It is one
integration with two parts:

- **Sensors** — 173 sensors that read the local API of the battery with a time
  schedule, so the battery is not overloaded, and 20 sensors for values that the
  battery does not report, such as the time that remains and the efficiency.
- **Card** — one clear card on the dashboard with the charge, the power, the
  time that remains, the battery packs, and the solar inputs. It has a dashboard
  for daily use, charts of the past, and extra views with every value.

You can also use the sensors without the card, for example:

- in the energy dashboard of Home Assistant, with the energy that the battery
  charges and discharges;
- in an automation that reacts to the charge or the state of the battery;
- in a chart that compares the solar inputs or the battery packs.

The name comes from the Greek _dynamis_ (δύναμις), power. It is the power that a
home battery holds and gives back.

Dynamis is made for the Indevolt SolidFlex 2000, and tested with one that has
two extra battery packs. Other batteries of generation 2 are not tested.
Batteries of generation 1, such as the BK1600, and batteries of other brands are
not supported.

> [!NOTE]
>
> This is an independent project. It is not made, endorsed, or supported by
> Indevolt.

## Screenshots

These screenshots show the card with a simulated battery with two packs. The
card supports both light and dark mode; the screenshots use dark mode.

### Desktop

<details>
  <summary>Desktop views (click to expand)</summary>

Dashboard:

![Dashboard on desktop](./docs/images/screenshot_desktop_dashboard.png)

Dashboard, with values that stand out:

![Values that stand out on desktop](./docs/images/screenshot_desktop_stands_out.png)

Traces:

![Traces on desktop](./docs/images/screenshot_desktop_traces.png)

Traces, with the calendar:

![Calendar on desktop](./docs/images/screenshot_desktop_calendar.png)

Data:

![Data view on desktop](./docs/images/screenshot_desktop_data.png)

API:

![API reference on desktop](./docs/images/screenshot_desktop_api.png)

Help:

![Help on desktop](./docs/images/screenshot_desktop_help.png)

</details>

### Wall tablet

<details>
  <summary>Wall display (click to expand)</summary>

With the modern house:

![Wall display](./docs/images/screenshot_wall_display.png)

With terraced houses, on Christmas evening:

![Wall display at Christmas](./docs/images/screenshot_wall_display_christmas.png)

With everything in proportion:

![Wall display with everything in proportion](./docs/images/screenshot_wall_display_proportion.png)

</details>

### Smartphone

<details>
  <summary>Smartphone views (click to expand)</summary>

Dashboard:

![Dashboard on a smartphone](./docs/images/screenshot_smartphone_dashboard.png)

Traces:

![Traces on a smartphone](./docs/images/screenshot_smartphone_traces.png)

Data:

![Data view on a smartphone](./docs/images/screenshot_smartphone_data.png)

API:

![API reference on a smartphone](./docs/images/screenshot_smartphone_api.png)

Help:

![Help on a smartphone](./docs/images/screenshot_smartphone_help.png)

</details>

### Visual editor

<details>
  <summary>Pages of the visual editor (click to expand)</summary>

The menu:

![Editor: the menu](./docs/images/screenshot_editor_menu.png)

The page General:

![Editor: general](./docs/images/screenshot_editor_general.png)

The page Wall display:

![Editor: wall display](./docs/images/screenshot_editor_wall_display.png)

The page Holidays:

![Editor: holidays](./docs/images/screenshot_editor_holidays.png)

</details>

## Project Status

> [!WARNING]
>
> **Status:** Work in Progress (WIP)
>
> This project is currently under **active development**. Its structure,
> features, and content are subject to change **frequently and without notice**.

> [!IMPORTANT]
>
> Contributions are not accepted for now. When release v1.0.0 is published,
> contributions are very welcome.

## Getting Started

### Requirements

- Home Assistant 2026.12.3 or newer, on the same network as the battery.
- An Indevolt SolidFlex 2000 with the local API switched on in the Indevolt app,
  with the protocol HTTP.
- Recommended: a fixed address for the battery, for example a DHCP reservation
  in your router.

### Install Dynamis

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=homelab-alpha&repository=dynamis&category=integration)

1. Select the badge above, or go to **Settings > Marketplace** and search for
   **Dynamis**. Until Dynamis is in the catalog of the Marketplace, use the
   badge; adding a repository by link needs a GitHub connection in the
   Marketplace. The category is **Integration**.
2. Download Dynamis, and restart Home Assistant.
3. Open **Settings**, **Devices & services**. When Home Assistant finds the
   battery, **Dynamis** is there under **Discovered**: select **Add**, and
   continue with step 5.
4. Is it not there? Select **Add integration** and **Dynamis**, and fill in the
   IP address of the battery. The port is 8080; add another port after the
   address, for example `192.168.1.100:8081`.
5. [Reload the browser](#reload-the-browser), and add the card **Dynamis** to a
   dashboard. The integration loads the card itself, so it needs no dashboard
   resource.

Updates arrive as an update entity. Restart Home Assistant after each update,
and [reload the browser](#reload-the-browser). The release notes of every
version are on the
[releases page](https://github.com/homelab-alpha/dynamis/releases).

> [!NOTE]
>
> Home Assistant has an integration of its own for this battery, **Indevolt**,
> and also shows it under **Discovered**. Do not use both at the same time,
> because the API of the battery is slow. Select **Ignore** for the one that you
> do not use.

Did the address of the battery change? When the old address does not answer any
more and Home Assistant finds the same battery at a new address, Dynamis uses
the new one. That works only for an IP address: a hostname that you filled in
stays. Otherwise, open the menu of the integration (the three dots) and select
**Reconfigure**. The sensors and their history stay.

To install without the Marketplace, copy
[`custom_components/dynamis/`](./custom_components/dynamis/) to
`custom_components/dynamis/` in the configuration folder of Home Assistant, and
continue with the restart in step 2.

### Reload the Browser

The browser keeps the page of Home Assistant, so after an installation or an
update it does not know the new card yet. Reload the page on every device that
shows the card:

| Where                             | Reload    | Reload without the cache                          |
| :-------------------------------- | :-------- | :------------------------------------------------ |
| Safari on a Mac                   | Cmd+R     | Option+Cmd+R                                      |
| Chrome, Edge, or Firefox on a Mac | Cmd+R     | Shift+Cmd+R                                       |
| A browser on Windows or Linux     | Ctrl+R    | Ctrl+Shift+R                                      |
| The app of Home Assistant         | Pull down | The settings of the app, **Reset frontend cache** |

Is the card still not there, or does it look old? Then reload without the cache.
In Safari, Shift+Cmd+R does something else: it opens the Reader.

### Upgrade from v0.12.0 or Earlier

v0.13.0 has a new card. The sensors and their history stay, and a dashboard with
the options of an older version keeps working. One sensor calculates better: the
efficiency of the inverter is higher while the battery charges, because the
power to the home now [counts too](#calculated-sensors). After the update,
restart Home Assistant and [reload the browser](#reload-the-browser).

| Up to v0.12.0                                                         | Now                                                                                                                                      |
| :-------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| The modes **Standard** and **Advanced**                               | One view **Dashboard** with everything, and the view **Traces**                                                                          |
| The view **Schematic**                                                | Gone. The [wall display](#wall-display) shows the battery with the direction of the power                                                |
| The views **Data**, **API**, and **Help** were always in **Advanced** | Off by default. Turn them on in the visual editor, on the page **General**                                                               |
| **Kiosk** showed the same card, but larger                            | `kiosk` shows the wall display, without buttons. A small screen shows the views                                                          |
| The installed solar power and the charge cycles, in the card          | In the settings of the integration, see [Adjust Dynamis](#adjust-dynamis-to-your-system)                                                 |
| The charts had bars, and one total of the sun                         | Lines up to an hour, bars for longer steps, and every solar input (`chart_style: bars` and `show_mppt: false` bring the old charts back) |
| The visual editor had sections                                        | It has pages and a search field                                                                                                          |

The options that are gone are below the table of the [options](#options).

### Upgrade from v0.7.1 or Earlier

Up to v0.7.1 Dynamis was a card, and RESTful files made the sensors. Both are
now in the integration. The integration takes over your sensors, with their
entity IDs, names, areas, and history. Your card and its options stay on the
dashboard.

1. Make a backup of Home Assistant.
2. Remove Dynamis from the Marketplace or HACS. It is there as a dashboard card,
   and a repository can have only one category. Did you install the card by
   hand? Then remove its dashboard resource and the file.
3. Remove the RESTful files of Dynamis from your configuration, and the address
   `indevolt_api_resource` from `secrets.yaml`. **Do not remove the sensors in
   Home Assistant, and do not delete their statistics.**
4. Download Dynamis as described in [Install Dynamis](#install-dynamis), and
   restart Home Assistant. The old sensors are now unavailable.
5. Add the integration **Dynamis**, as described there. It finds the old
   sensors. Select **Take them over, with their history**.
6. [Reload the browser](#reload-the-browser).

When the old card is still loaded, Home Assistant shows the repair **Remove the
old Dynamis card** in its settings, with the address of the resource to remove.

Do you want to try it first? Keep the RESTful files, and select **Test next to
them, with temporary names** in step 5. The names of these devices and sensors
start with `Dynamis Test`. Later, remove the RESTful files, restart Home
Assistant, open the settings of the integration (the gear icon), and select
**Take over existing sensors**. This also removes the test sensors.

### Take Over the Template Sensors

Up to v0.2.0 Dynamis had template sensors for the
[calculated sensors](#calculated-sensors). Do you still have them? Dynamis takes
them over, with their entity IDs, names, areas, and history. Until then it does
not add its own sensors for these values, and Home Assistant shows the repair
**Dynamis can take over your template sensors**.

1. Make a backup of Home Assistant.
2. Remove these template sensors from your YAML files. **Do not remove the
   sensors in Home Assistant, because that removes their history.**
3. Restart Home Assistant. Dynamis takes the sensors over by itself.
4. Open the settings of the integration (the gear icon), select **Calculated
   values**, and fill in the power of your solar panels.

Dynamis looks at the unique ID, such as `indevolt_api_inverter_efficiency`. Do
you want to keep your own template sensors? Then ignore the repair.

These values change, so you can see a step in their charts:

- The time that remains no longer counts an extra loss of 20%.
- The efficiency of the inverter is unknown while the battery waits, not 0%.
  While the battery charges, the power to the home counts too.
- A missing value no longer counts as 0.

The template sensors with a total or an average, such as `Battery Packs Current`
and `MPPT Temperature Average`, have no replacement. Dynamis does not take them
over, so remove them yourself, or keep them.

### Adjust Dynamis to Your System

Open the settings of the integration (the gear icon), select **Calculated
values**, and fill in what fits your system:

- **Solar power on MPPT 1 to 4:** the installed power of the panels in watts.
  Without it, the performance of the panels is unknown.
- **Battery life:** the charge cycles in the life of the battery. The default is
  8000, with one cycle a day.

The card reads these values from the [calculated sensors](#calculated-sensors),
and it finds the battery packs by itself.

### Remove Dynamis

1. Remove the card **Dynamis** from your dashboards.
2. Open **Settings**, **Devices & services**, **Dynamis**, the menu with the
   three dots, and select **Delete**. This also removes the devices and sensors.
3. Remove Dynamis from the Marketplace or HACS. Did you install it by hand? Then
   delete the folder `custom_components/dynamis/`.
4. Restart Home Assistant.

Dynamis does not change the battery, so there is nothing to undo there. Home
Assistant keeps the long-term statistics of the sensors until you delete them.

## Card

See [Screenshots](#screenshots) for a picture of each view.

### Views

The header has a button for each view. **Dashboard** and **Traces** are always
there. Turn on **Data**, **API**, and **Help** in the visual editor, or with
`show_data`, `show_api`, and `show_help`.

**Dashboard** is one screen with all present values:

- the charge, the energy in the battery, and the time at which the battery is
  full or at its reserve;
- the street of today: a house for each hour, as high as the charge of that
  hour. Two lit windows are 10%. The faint green houses are the hours to come,
  and the dark street behind it is yesterday;
- the sun by day and the moon at night, with the real [weather](#weather) when
  Home Assistant has a weather sensor;
- the power that goes in and out, each with its total. A device on the
  [bypass](#bypass) has a part of its own while it takes power;
- a tile for the main battery and for each battery pack, with the voltage of
  both cells, the state of charge (SoC), the health (SoH), the depth of
  discharge (DoD), and three temperatures;
- the solar inputs, the energy of today for every hour, and the efficiency and
  the life of the battery.

**Traces** shows the past in charts, for the whole battery and for each of its
parts. See [Traces](#traces).

**Data** shows the values of the sensors in tables, with their API keys. The
filter finds a row by its name or its key. Cell voltages have two decimals, as
many as the battery reports, and the battery life left is in years, months, and
days. The card calculates the depth of discharge, because the sensor of the
battery always reports 0%.

**API** shows the numbers to read the battery yourself. See
[API Reference](#api-reference).

**Help** explains the words and the colors of the card in plain language, such
as MOSFET, MPPT, and reserve. The filter finds a word, also in its explanation.

A warning, such as an event of the inverter, shows in the header of every view.

Select a value on the Dashboard to go to its chart in the traces. A value
without a chart, such as the power from the grid, opens the history of its
sensor in Home Assistant. So does a value in a table.

### API Reference

The view **API** shows the numbers to read the battery yourself, for example in
your own sensor or script. Choose a battery, an interface, and a list:

| Button             | Shows                                                                                                        |
| :----------------- | :----------------------------------------------------------------------------------------------------------- |
| **SolidFlex 2000** | The battery that Dynamis supports                                                                            |
| **BK1600**         | The BK1600 and the BK1600 Ultra, for reference only                                                          |
| **HTTP API**       | The keys of `Indevolt.GetData`                                                                               |
| **Modbus**         | The registers for Modbus TCP and RTU                                                                         |
| **MQTT**           | The points; they have the same numbers as the keys of the HTTP API                                           |
| **Tested**         | The sensors of Dynamis with their numbers, compared with the documentation of Indevolt                       |
| **Indevolt docs**  | Everything in the documentation: the numbers with their names, the four HTTP calls, and the messages of MQTT |

> [!IMPORTANT]
>
> Only 177 keys of the HTTP API of the SolidFlex 2000 are tested with a real
> battery, except those of packs 3, 4, and 5. Key 120, the number of solar
> inputs, comes from the documentation. Dynamis does not use Modbus and MQTT,
> and it does not support the BK1600. Those numbers are not tested, and their
> button **Tested** shows 0.

The numbers come from the
[documentation of Indevolt](https://docs.indevolt.com/nl/docs/hardware/open-data/http-api),
as it was on December 31, 2026.

In **Tested**, the color of a number tells how it compares, and the buttons
above the tables show only the numbers of one color. For the HTTP API of the
SolidFlex 2000:

| Color  | Button           | Keys | Meaning                                                     |
| :----- | :--------------- | ---: | :---------------------------------------------------------- |
| None   | Correct          |  173 | The documentation has the same key, or the key is confirmed |
| Orange | Several keys     |    0 | The documentation has a second key for the same value       |
| Purple | Not in the docs  |    5 | Only Dynamis has this key                                   |
| Blue   | Only in the docs |   35 | Dynamis has no sensor for this key                          |

For the others, purple is a sensor without a number, such as the voltage of a
cell over Modbus. For the BK1600, orange is another key than for the
SolidFlex 2000. Green is a number that was tested.

Eleven keys are confirmed as correct, although the documentation has a second
key for them or does not have them. **Help** lists them, and also the keys that
have other codes than the documentation: two of pack 5 (9278 and 9279), and the
state of the solar inputs (26910 to 26913). A range, such as 26000–26047, counts
as one key. Keys that only write are not in **Tested**.

The filter finds a name or a number. A number also finds the range that holds
it, such as 26010 in 26000–26047. The card cannot start in **API** or **Help**.

> [!CAUTION]
>
> Some keys and registers change the battery when you write to them. The card
> itself only reads.

### Traces

The traces show the past in charts below each other, on one time axis. The parts
of the battery follow each other on one page, so you can scroll through all of
them. The list goes along and opens the part that you see. Select another part
in the list to go to it. The period, the zoom, and the chosen moment are the
same for all parts. The names and the values stand above each chart: the latest
ones, or those of the moment that you choose. After zooming in, they are those
of the last step that shows.

| Part                | Charts                                                                                                                                                                                                                                                 |
| :------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Battery**         | The voltage of all packs together, their average current, the power, and of the inverter the apparent power, the reactive power, the power factor, and the frequency; then the total of the solar inputs, the exact SoC, and the energy since midnight |
| **MPPT**            | The voltage, the current, and the power of each solar input that gave power, and their total on top of each other                                                                                                                                      |
| **Main**            | Both cells, the voltage, the current, the power of the battery and its heating, SoC, SoH, and DoD                                                                                                                                                      |
| **Pack 1** to **5** | The same as Main, for each battery pack                                                                                                                                                                                                                |
| **Compare packs**   | Every value with a line for each pack: voltages, current, power, SoC, SoH, DoD, and temperatures                                                                                                                                                       |
| **Temperature**     | The transformer of the inverter, the battery, the MOSFETs, and the heating of each pack, and the solar inputs                                                                                                                                          |

The power of the battery comes from its own sensor, as on the Dashboard. The
battery reports no power for a pack, so that is its voltage times its current.
Charging stands above zero, and discharging below it.

The **Reactive power** is off by default: the battery has a sensor for it, but
gives it no values. Turn it on in the visual editor, or with `traces: all`.

The two dotted lines in the SoC and the DoD are the reserve that you set, and
5%: the charge at which the battery always stops. A blue line marks the present
moment, except in steps of a day or longer.

**Choose what you see.** A wide card has the list of the parts on the left, with
the charts of the open part below its name. Select a chart to go to it. On a
narrow card, the parts stand in a row that stays at the top of the screen. Next
to the name **Compare packs**, the buttons **Main** and **1** to **5** hide or
show a pack until you load the page again. Only the charts near the screen ask
Home Assistant for their values.

To keep a choice of charts, use the visual editor or the option `traces`. With
`show_checkboxes`, the list also has a checkbox for each chart, which counts
until you load the page again. A chart of a pack counts for Main and all packs,
and a part without charts is not in the list.

```yaml
type: custom:dynamis-card
traces:
  - power
  - charge
  - pack_cells
  - pack_soc
  - solar
```

| Part               | Names                                                                                                                                                    |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Battery**        | `battery_voltage`, `battery_current`, `power`, `apparent_power`, `reactive_power`, `power_factor`, `frequency`, `battery_solar`, `battery_soc`, `charge` |
| **MPPT**           | `mppt_voltage`, `mppt_current`, `mppt_power`, `solar`                                                                                                    |
| **Main and packs** | `pack_cells`, `pack_voltage`, `pack_current`, `pack_power`, `pack_soc`, `pack_soh`, `pack_dod`                                                           |
| **Compare packs**  | `cell_1`, `cell_2`, `voltage`, `current`, `power_packs`, `soc`, `soh`, `dod`, `temperature`, `mos`, `heating`                                            |
| **Temperature**    | `temperature_inverter`, `temperature_packs`, `temperature_mppt`                                                                                          |

**Bars and lines.** Steps up to an hour are lines, and steps of a day or longer
are bars. Choose one of them for all steps with `chart_style`, or turn on the
buttons for it with `show_chart_type_button`. Voltages, temperatures, and the
values of several packs are always lines, and so is the energy since midnight.
When bars would be too thin, for example 1,440 minutes on one screen, they
become a line. Zoom in, and the bars come back. A value of zero has a gray line
or a flat gray bar. Without data there is nothing.

**One moment.** Point at a chart, or put a finger on it. Every chart shows its
values at that moment, and the time stands next to the buttons. The moment
follows the mouse. On a touchscreen, a tap keeps the moment; tap again to let it
go. With the keyboard, the arrow keys, Page Up, Page Down, Home, and End choose
a moment, and Escape lets it go.

**Period and calendar.** Choose a day, a week, a month, or a year. The arrows go
one period back or forward, and the same button again goes back to now. The
button between the arrows opens the calendar. Select a quarter there, or a first
and a last day for an own period. The same day twice shows one day. The number
of a day is its energy in kWh: discharged, charged, or solar (`calendar_value`).
A day with more energy has more color. The arrows of a quarter go to the same
quarter of another year.

**Zoom.** All charts zoom at the same time. It works as in the history of Home
Assistant:

- Drag over a chart with the mouse to zoom to that part.
- Double-click or double-tap to zoom in, and again to see everything.
- Use Ctrl or Cmd with the wheel, or pinch with two fingers. The wheel alone
  scrolls the page. While the charts are zoomed, Shift with the wheel, or
  scrolling sideways, moves the part that is visible.
- With the keyboard, the keys + and - zoom, and 0 shows everything again.
- While the charts are zoomed, a bar at the bottom shows the part that is
  visible. Drag the bar or its ends, or select the button next to it to reset
  the zoom.

In a day or a week you can zoom in to 30 seconds. The part that shows then gets
shorter steps, from the states that Home Assistant keeps: 5 seconds in half an
hour, and 1 second in five minutes. Only that part is read, so it stays fast.
The integration reads the power, the current, and the total charge every 5
seconds, and the other values every minute. A line can therefore stay flat for
some seconds.

**Data.** The card reads what Home Assistant keeps, so it needs no other sensors
and no other settings. The buttons at the top choose the step:

| Period                | Steps                              | Opens with                          |
| :-------------------- | :--------------------------------- | :---------------------------------- |
| Today                 | 1 minute, 5 minutes, or 15 minutes | 1 minute (`resolution_today`)       |
| Another day           | 1 minute, 5 minutes, or 15 minutes | 5 minutes (`resolution_other_days`) |
| A week, up to 14 days | 15 minutes, 1 hour, or a day       | 1 hour                              |
| A month               | 1 hour, a day, or a week           | A day                               |
| A quarter or a year   | A day, a week, or a month          | A week                              |

An own period has the steps of the period that is as long. Longer than a year,
it has a week or a month.

Steps up to an hour show the average power in W. Longer steps show the highest
power and current of the battery, the energy in kWh of the sun and the battery,
and the average of all other values.

The card only loads a chart when it is on the screen, or almost.

Home Assistant keeps short steps for about 10 days (`purge_keep_days` of its
recorder). After that, a day has only steps of 1 hour, and a week has 1 hour or
a day. The card finds out by itself which steps are there. In steps of an hour,
the present hour shows when it is over.

Steps of 1 minute come from the history, because Home Assistant has no
statistics of a minute. That is much more data, so they can take longer to load.
On a slow system, choose `5min` or `15min` for `resolution_today`.

The battery reports no energy per solar input. For a day, a week, or a month the
card divides the energy of the sun over the inputs by their average power.

### Wall Display

Turn on **Use as wall display** in the visual editor, or set `kiosk: true`. In
place of the views, the card then shows the battery in three dimensions:

- the main unit and the packs as a tower with their charge, and around it the
  solar panels, the home, the grid, and the bypass, each with its values;
- light that runs in the direction of the power. With more power the line is
  thicker and the light runs faster, and without power the line is gray. The
  solar inputs come together in one line;
- a line on the side of the battery, between the inverter and the packs. The
  light runs down while the packs charge, and up while they discharge;
- with a smart meter, the power that your home takes from the grid or gives back
  to it, and what your home uses, see [Smart Meter](#smart-meter);
- the charge, the time at which the battery is full or at its reserve, and the
  warnings of the battery;
- six values with their line of today, and the clock with the date. The voltage
  is the total of all packs, and the current is their average. The gray line
  behind the charge is yesterday.

Good to know:

- It has no buttons. For the views on another device, use a second dashboard
  without this option.
- It needs a screen of about 8 inches or larger, of which the shortest side is
  600 px or more. A smartphone shows the views.
- It fills the window in a dashboard of the type **Panel (single card)**.
  Everything fits on the screen without scrolling. On a screen that is higher
  than wide, the values stand below the picture, and on a small or a low one on
  the right of it, such as on a tablet next to the sidebar of Home Assistant.
- It is dark, unless `color_scheme` is `light`.
- A solar input that gave no power since yesterday and reports no panel has a
  cross.
- **Pixel shift** moves the picture a few pixels every five minutes, against
  burn-in.
- With less motion on the device, the light stands still.

#### Size

By default, the battery is large, with its values on it. With `real_size`, all
things are in proportion: the home is the largest part of the picture, and the
battery and the solar panels have their real size next to it. The values of the
battery then stand in a list.

#### Bypass

The post next to the battery is the bypass, the socket on the battery:

| Picture                              | Meaning                                         |
| :----------------------------------- | :---------------------------------------------- |
| A dim socket                         | The bypass is off                               |
| A socket without a plug              | The bypass is on, without power                 |
| A plug with a lamp                   | A device takes power                            |
| A plug with a solar panel            | A microinverter. The light runs to the battery  |
| A cross on the grid, and a dark home | A power cut. Only the bypass still has power    |
| An orange value                      | More power than Indevolt allows for a long time |

The limits are 3,600 W for a device and 2,400 W for a microinverter. Without the
grid they are 2,400 W and 1,200 W. The card only shows the bypass; the app of
Indevolt turns it on and off.

The sensor **System Event** tells that there is a power cut. The integration
reads the events every minute, so the picture can change a minute later.

The AC output of the battery also counts a device on the bypass. So **To home**
on the Dashboard is the AC output without that device, and the device has a part
of its own while it takes power.

#### Smart Meter

Is a smart meter (P1 meter) connected to the battery in the app of Indevolt? The
wall display then also shows the power between your home and the grid. All power
goes through your home, in this order:

- **From the sun:** to your home, then to the battery, and only what is left to
  the grid.
- **From the grid:** to your home, and then to the battery.

So with a full battery, your home gets its power first, and the rest goes on to
the grid. The value at the grid is that of the meter: **From grid** or **To
grid**. Below the AC output stands what your home uses.

- The power of the solar inputs goes to your home first, then to the battery,
  and to the grid when the battery is full. A full battery keeps less than 50 W
  for itself.
- Does your battery do it the other way around? Set `solar_first: battery`, or
  choose **Battery** in the visual editor. Below 100%, the battery then stores
  the power of its solar inputs, and only a full battery gives it to your home.
  The card only shows what your battery does, and changes nothing in it.
- Dynamis calculates what your home uses from the meter, the AC input and output
  of the battery, and the sensors of `roof_entities`. With solar panels that
  have no such sensor, the value is too low, or it does not show.
- The color of a line says where the power comes from: yellow from the sun,
  purple from the grid, and blue from the battery. Power of the sun that goes
  back to the grid is green. The line from the battery to your home is yellow
  while the sun gives more than the battery itself. When the battery takes power
  from the sun and from the grid, its line has the color of the largest part.
- Below 25 W the grid has no light and no direction, because the meter always
  moves a little around 0.
- A positive value of **P1 Meter Power** is power from the grid, and a negative
  value is power to the grid. The documentation of Indevolt does not say this.
- Without a meter, the picture shows only the power that the battery takes and
  gives. What your home takes from the grid is then not known.

#### Grid

In the Netherlands, the cables in a street are below the ground. Other countries
have poles. Choose what fits with `grid_type`, and for a picture in proportion
with `grid_type_real_size`:

| Value              | Grid                                               | In proportion only |
| :----------------- | :------------------------------------------------- | :----------------- |
| `lattice`          | A mast of steel bars                               | No                 |
| `wintrack`         | A Wintrack: two smooth poles                       | No                 |
| `pole`             | A wooden pole                                      | No                 |
| `station`          | A small transformer station                        | No                 |
| `station_lattice`  | A station, and masts of steel bars behind the home | Yes                |
| `station_wintrack` | A station, and Wintrack masts behind the home      | Yes                |

#### Homes

Choose the home with `home_type`:

| Value              | Home                | Neighbors |
| :----------------- | :------------------ | :-------- |
| `modern`           | Modern house        | No        |
| `detached`         | Detached house      | No        |
| `semi_detached`    | Semi-detached house | Yes       |
| `terraced`         | Terraced house      | Yes       |
| `canal_house`      | Canal house         | Yes       |
| `bungalow`         | Bungalow            | No        |
| `villa`            | Villa               | No        |
| `farmhouse`        | Farmhouse           | No        |
| `tiny_house`       | Tiny house          | No        |
| `houseboat`        | Houseboat           | No        |
| `apartment`        | Apartment building  | Yes       |
| `apartment_luxury` | Luxury apartments   | Yes       |
| `penthouse`        | Penthouse           | Yes       |

**Solar panels on the roof.** Do you already have solar panels that are not
connected to the battery? Choose the sensors of your solar inverters with
`roof_entities`, or in the visual editor. Every sensor of a power works. The
panels then show on the roof, and shine while they give power.

```yaml
type: custom:dynamis-card
kiosk: true
roof_entities:
  - entity: sensor.solar_power_1
    name: east
    voltage: sensor.solar_voltage_1
  - entity: sensor.solar_power_2
    name: Workshop
```

Each inverter has a row below the solar inputs of the battery, and **Solar** is
all of them together: MPPT 1 to 4, and every sensor. Give an inverter a name
with `name`. In the visual editor you choose one from a list, or **Custom** for
a name of your own. These names show in the language of the card:

- Directions: `north`, `north_east`, `east`, `south_east`, `south`,
  `south_west`, `west`, and `north_west`.
- Places: `house`, `flat_roof`, `dormer`, `extension`, `facade`, `balcony`,
  `garage`, `carport`, `shed`, and `garden`.

Any other name shows as you typed it. In the picture a name has at most 15
letters, and without a name it has a number. With `voltage`, the row also shows
the voltage of the panels, from a sensor in mV, V, or kV. More than four
inverters have one row together, without a voltage.

In the picture, the power runs from the panels over the wall to your home. Where
it goes from there, you see with a [smart meter](#smart-meter).

Only the wall display counts this power. It does not go through the battery, so
the Dashboard and the traces do not have it.

**A battery without solar inputs.** The SolidFlex 2000 ECO has no MPPT. Dynamis
finds that out with the sensor **Number Of Solar Inputs**. The card then shows
no solar inputs, no panels on the ground, and no charts of the sun, and they are
in no calculation.

The windows of your home have light while power goes to it, or with
`light_at_night` when it is dark outside. In a building with more homes, only
your home has light. With `show_neighbors`, the other homes have their own
lights in the evening.

With `home_routine`, your home has a routine like the neighbors. Each room has
light at its own times: somebody gets up, comes home, cooks, watches television,
and goes to bed. By day, and while the grid is gone, the windows are dark. This
option takes the place of `light_at_night`.

> [!NOTE]
>
> The garden, the vehicle, the routine, and the neighbors are only a picture.
> They show nothing about your real garden, vehicle, or neighbors. The lights
> and the times of the vehicle are a simulation in your browser, that only uses
> the time.

With `show_car`, each home has an electric vehicle that fits it, such as a
tractor at the farmhouse and a boat at the houseboat. It leaves, comes back, and
charges at its own times.

#### Holidays

On a holiday, the wall display has decorations. With `holidays: still` they do
not move, and with `off` there are none.

| Name              | Holiday          | When                                                                    |
| :---------------- | :--------------- | :---------------------------------------------------------------------- |
| `new_year`        | New Year         | December 31 from 18:00 to January 1 at 3:00                             |
| `epiphany`        | Epiphany         | January 6 from 17:00                                                    |
| `carnival`        | Carnival         | Sunday to Tuesday, seven weeks before Easter                            |
| `valentines_day`  | Valentine's Day  | February 14                                                             |
| `good_friday`     | Good Friday      | Two days before Easter Sunday                                           |
| `easter`          | Easter           | Easter Sunday and Monday                                                |
| `kings_day`       | King's Day       | April 27, or April 26 when April 27 is a Sunday, from sunrise to sunset |
| `remembrance_day` | Remembrance Day  | May 4 from 18:00 to sunset                                              |
| `liberation_day`  | Liberation Day   | May 5, from sunrise to sunset                                           |
| `ascension_day`   | Ascension Day    | 39 days after Easter Sunday                                             |
| `mothers_day`     | Mother's Day     | The second Sunday of May                                                |
| `pentecost`       | Pentecost        | Sunday and Monday, seven weeks after Easter                             |
| `fathers_day`     | Father's Day     | The third Sunday of June                                                |
| `veterans_day`    | Veterans' Day    | The last Saturday of June, from sunrise to sunset                       |
| `princes_day`     | Budget Day       | The third Tuesday of September, from sunrise to sunset                  |
| `animal_day`      | World Animal Day | October 4                                                               |
| `halloween`       | Halloween        | October 31 from sunset                                                  |
| `saint_martin`    | Saint Martin     | November 11 from 17:00 to 21:00                                         |
| `sinterklaas`     | Sinterklaas      | December 5 from 17:00                                                   |
| `christmas`       | Christmas        | December 24 from 17:00 to the end of December 26                        |

In the Netherlands all of them are on. In another country only New Year, Easter,
and Christmas are on. The card reads the country from the settings of Home
Assistant. Choose your own days with the names in the table:

```yaml
type: custom:dynamis-card
kiosk: true
holiday_days:
  - easter
  - christmas
```

When two days fall together, one of them shows.

### Options

The card works without any option:

```yaml
type: custom:dynamis-card
```

Every option is in the visual editor, in English and Dutch. It has seven pages,
in the order in which you set up the card:

| Page             | Has                                                                                    |
| :--------------- | :------------------------------------------------------------------------------------- |
| **Battery**      | The sensors, the battery packs, and the direction of the solar panels                  |
| **General**      | The views, the colors and the size, the time, the weather, the header, and the buttons |
| **Dashboard**    | The street with the sun and the moon, and the tiles at the bottom                      |
| **Traces**       | The first period, the charts that show, and their look                                 |
| **Warnings**     | The limits at which a value turns orange                                               |
| **Wall display** | The screen, the size, your home, the grid, and the lights, with pictures               |
| **Holidays**     | The decorations, and every holiday with its next date                                  |

Search for an option at the top of the menu, by its name or by what it does. An
option that needs another one only shows while that one is on. The menu shows
how many options of a page you changed, and **Reset this page** sets them back.

| Option                      | Default                | What it does                                                                                               |
| :-------------------------- | :--------------------- | :--------------------------------------------------------------------------------------------------------- |
| `entity_prefix`             | `sensor.indevolt_api_` | The first part of the entity IDs of the sensors                                                            |
| `packs`                     | `auto`                 | `auto` shows the packs that report values; `0` to `5` sets the number                                      |
| `show_header`               | `true`                 | The logo and the title                                                                                     |
| `title`                     | `Dynamis`              | The title of the card                                                                                      |
| `view`                      | `dashboard`            | The view in which the card starts: `dashboard`, `traces`, or `data`                                        |
| `show_data`                 | `false`                | The view **Data**, with a table of every sensor                                                            |
| `show_serials`              | `false`                | The serial numbers in that view                                                                            |
| `show_api`                  | `false`                | The view **API**, with the numbers of the interfaces                                                       |
| `show_help`                 | `false`                | The view **Help**, with the words of the card                                                              |
| `show_summary`              | `true`                 | The charge and the street of today, at the top of the Dashboard. When it is off, the header has the charge |
| `show_sun`                  | `true`                 | The sun by day, next to the charge. The clouds follow the solar power                                      |
| `show_moon`                 | `true`                 | The moon at night, with its real phase                                                                     |
| `show_yesterday`            | `true`                 | The street of yesterday, behind the street of today, and its line on the wall display                      |
| `show_stats`                | `true`                 | The three tiles at the bottom of the Dashboard: solar inputs, energy, and life                             |
| `show_energy_chart`         | `true`                 | The bars above the energy of today                                                                         |
| `show_weather`              | `true`                 | The real [weather](#weather) and the temperature, when Home Assistant has a weather sensor                 |
| `weather_entity`            | `weather.buienradar`   | The weather sensor                                                                                         |
| `show_panel_angle`          | `false`                | The best angle of the solar panels in each season, below the solar inputs                                  |
| `panel_direction`           | `south`                | The side to which the panels look: `south`, `southeast_southwest`, `east_west`, or `custom`                |
| `panel_azimuth`             | `180`                  | That side in degrees, with `custom`: `0` is north, `90` east, `180` south, and `270` west                  |
| `solar_first`               | `home`                 | Where the power of the solar inputs goes first: `home` or `battery`, see [Smart Meter](#smart-meter)       |
| `traces`                    | `auto`                 | The charts of the traces: `auto` (all but the reactive power), `all`, or a list, see [Traces](#traces)     |
| `show_checkboxes`           | `false`                | A checkbox for each chart in the list next to the charts                                                   |
| `period`                    | `day`                  | The period in which the traces start: `day`, `week`, `month`, or `year`                                    |
| `resolution_today`          | `1min`                 | The step in which today starts: `1min`, `5min`, or `15min`                                                 |
| `resolution_other_days`     | `5min`                 | The step in which another day starts: `1min`, `5min`, or `15min`                                           |
| `chart_style`               | `auto`                 | `auto` is lines up to an hour, and bars for longer steps; or `bars` or `line`                              |
| `calendar_value`            | `discharged`           | The energy of each day in the calendar: `discharged`, `charged`, or `solar`                                |
| `show_mppt`                 | `true`                 | Every solar input (MPPT) that gave power, on top of each other. When it is off, only the total             |
| `show_hour_grid`            | `false`                | Vertical lines at the hours or days in the charts                                                          |
| `show_now_marker`           | `true`                 | The line at the present moment                                                                             |
| `show_extremes`             | `false`                | Labels at the highest and the lowest cell voltage and temperature                                          |
| `show_average_line`         | `false`                | The average cell voltage and temperature of the part that shows, with its value                            |
| `average_line_size`         | `medium`               | The thickness of that line: `small`, `medium`, or `large`                                                  |
| `show_legend`               | `true`                 | The names and values above each chart                                                                      |
| `show_controls`             | `true`                 | All buttons of the card; the next four options hide one group                                              |
| `show_view_button`          | `true`                 | The buttons Dashboard and Traces, and those of the extra views                                             |
| `show_period_button`        | `true`                 | The buttons for the period, the arrows, and the calendar of the traces                                     |
| `show_resolution_button`    | `true`                 | The buttons for the step of the traces                                                                     |
| `show_chart_type_button`    | `false`                | The buttons for bars or a line                                                                             |
| `bar_opacity`               | `100`                  | The opacity of the bars in %; `0` shows only their outline                                                 |
| `line_opacity`              | `60`                   | The opacity of the area below a line in %; `0` shows only the line                                         |
| `limit_cell_spread`         | `0.03`                 | Orange: a cell this many volts or more from the median of the cells that do the same                       |
| `limit_charge_spread`       | `5`                    | Orange: a pack this many % or more from the median charge of all packs                                     |
| `limit_health_low`          | `80`                   | Orange: a pack with a health below this %                                                                  |
| `limit_temperature_low`     | `5`                    | Orange: a pack at this temperature in °C or colder                                                         |
| `limit_temperature_high`    | `45`                   | Orange: a pack at this temperature in °C or warmer                                                         |
| `limit_electronics_high`    | `60`                   | Orange: the MOSFETs of a pack at this temperature in °C or warmer                                          |
| `time_format`               | `auto`                 | `auto` follows your Home Assistant profile; or `12` or `24`                                                |
| `axis_am_pm`                | `false`                | AM and PM below the charts, with a 12-hour clock                                                           |
| `axis_minutes`              | `true`                 | `00:00` in place of `00` below the charts and the street                                                   |
| `color_scheme`              | `auto`                 | `auto` follows the Home Assistant theme; or `light` or `dark`                                              |
| `display_mode_desktop`      | `auto`                 | `auto`, `compact`, or `regular` on desktop and laptop. Auto is compact below 720 px                        |
| `display_mode_touch`        | `auto`                 | The same values, on tablet and smartphone                                                                  |
| `kiosk`                     | `false`                | The [wall display](#wall-display) in place of the views, on a screen of about 8 inches or larger           |
| `show_clock`                | `true`                 | The time on the wall display                                                                               |
| `show_date`                 | `true`                 | The date on the wall display                                                                               |
| `weather_effects`           | `off`                  | The [weather](#weather) in the picture with a large battery: `animated`, `still`, or `off`                 |
| `weather_effects_real_size` | `animated`             | The same with `real_size`                                                                                  |
| `real_size`                 | `false`                | Everything on the wall display in proportion, see [Size](#size)                                            |
| `grid_type`                 | `lattice`              | The grid on the wall display, see [Grid](#grid)                                                            |
| `grid_type_real_size`       | `station`              | The same with `real_size`                                                                                  |
| `home_type`                 | `modern`               | The home on the wall display, see [Homes](#homes)                                                          |
| `roof_entities`             | `[]`                   | The sensors with the power of the panels on the roof, in W, kW, or MW                                      |
| `show_garden`               | `false`                | Trees and grass that change with the season, and bushes                                                    |
| `show_car`                  | `false`                | An electric vehicle that fits the home, with a charging station. It is only a picture                      |
| `home_routine`              | `false`                | Each room of your home has light at its own times in the evening and the morning. It is a simulation       |
| `light_at_night`            | `false`                | Light in the home when it is dark outside, in place of when power goes to it                               |
| `show_neighbors`            | `false`                | A simulation of the lights of the neighbors, for a building with more homes                                |
| `holidays`                  | `animated`             | Decorations on [holidays](#holidays): `animated`, `still`, or `off`                                        |
| `holiday_days`              | `auto`                 | The holidays that show: `auto`, or a list of their names                                                   |
| `pixel_shift`               | `false`                | Moves the picture of the wall display slightly every five minutes, against burn-in                         |

The options of older versions that are gone have no effect any more. You can
remove them: `mode`, `show_mode_button`, `display_mode_kiosk`,
`editor_expand_sections`, `battery_cycles`, and `solar_power_1` to
`solar_power_4`. A card with `view: schematic` starts in the Dashboard.

When a sensor misses one request, the card keeps its last value for one minute.

### Calculated Values

The battery does not report every value. The card shows the
[calculated sensors](#calculated-sensors) of the integration for the efficiency
of the system, the round trips, the performance of the solar panels, and the
life of the battery. It calculates these values itself, with the packs that are
installed:

| Value                    | Calculation                                                               |
| :----------------------- | :------------------------------------------------------------------------ |
| Usable energy            | Capacity × (charge − reserve), or the state when the charge is low        |
| Time remaining, end time | Energy until full or until the reserve ÷ the average power at the battery |
| Conversion loss          | Solar + AC input + battery − AC output                                    |
| Depth of discharge       | 100% − state of charge, because the battery always reports 0%             |

The power for the time that remains is measured at the battery, so the loss of
the inverter is already in it. The card uses the average power of the last five
minutes, and calculates the end time again every five minutes, so a cloud does
not make it jump. In the first minutes this can be every minute. A change
between charging and discharging, or a new reserve, counts at once. The card
reads the power of the last minutes from the history of Home Assistant.

When a value is missing, the card shows no time. Above 24 hours there is no end
time, because the sun and the use of power change too much.

The power of the battery also decides whether the card shows charging,
discharging, or standby. With little sun the battery itself reports standby
while it charges; the data view shows that state too.

#### Sun, Moon, and Clouds

The card calculates the place of the sun and the moon, and the phase of the
moon, with the time and the location of your Home Assistant. It asks no weather
service. Without a location there is no sun, no moon, and no best angle.

Without a [weather sensor](#weather), the clouds come from your own solar
panels. The card compares their power of the last ten minutes with the power
that a clear sky gives with the sun at that place:

| Part of a clear sky | The card shows |
| :------------------ | :------------- |
| 70% or more         | Sunny          |
| 45% to 70%          | Few clouds     |
| 28% to 45%          | Half cloudy    |
| 12% to 28%          | Cloudy         |
| Less than 12%       | Heavy clouds   |

- The clouds need the installed power of the panels in the
  [settings of the integration](#adjust-dynamis-to-your-system).
- Set the direction of the panels with `panel_direction`. Below the equator,
  `south` is north by itself.
- In doubt the sky is sunny: with a full battery, with a sun that is too low,
  and without the installed power. Shade on the panels looks like clouds.

#### Weather

Home Assistant can know the real weather, for example from the integration
Buienradar. The card then shows the temperature and the weather next to the
charge, and below the clock of the wall display. The picture of the sun or the
moon gets the real clouds, rain, snow, hail, fog, lightning, or wind.

- Every weather sensor works. Choose it with `weather_entity`, or in the visual
  editor.
- Without the sensor, or while it is unavailable, no weather shows, and the
  clouds follow your solar panels.
- The wall display can also show the weather in its picture, with motion
  (`animated`), as a still picture (`still`), or not (`off`). Each size has its
  own option: `weather_effects` is off with a large battery, and
  `weather_effects_real_size` has motion.
- At Christmas it always snows on the wall display, when the holidays are on.
- Lightning gives one soft flash in nine seconds at most.

#### Best Panel Angle

The best angle is the one that gives the most energy in a season with a clear
sky, in the direction of your panels. The angle for the whole year is an
estimate from weather data of places north of the equator. South of the equator
the card uses the same estimate, and that is not verified. The card does not
know the shade on your roof or the weather in a season.

### Values That Stand Out

A value outside a limit is orange with a sign, on the Dashboard, in the view
Data, and above the charts. The list **What stands out** on top of the Dashboard
says why. Select a row to open its chart. The limits are a hint to look closer,
not limits of the manufacturer. Change them in the visual editor, page
**Warnings**:

| Value                                  | Stands out                                                   | Option                                            |
| :------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------ |
| Voltage of a cell                      | 0.03 V or more from the median of the cells that do the same | `limit_cell_spread`                               |
| State of charge of a pack              | 5% or more from the median of all packs                      | `limit_charge_spread`                             |
| Health of a pack                       | Below 80%                                                    | `limit_health_low`                                |
| Temperature of a pack                  | 5 °C and lower, or 45 °C and higher                          | `limit_temperature_low`, `limit_temperature_high` |
| Temperature of the MOSFETs             | 60 °C and higher                                             | `limit_electronics_high`                          |
| State of a pack                        | Protection                                                   | —                                                 |
| Firmware of a pack                     | Differs from most packs, only in the view Data               | —                                                 |
| Event of a solar input or the inverter | Every event, except a solar input without a panel            | —                                                 |

A cell has a lower voltage while it gives power, and a higher one while it
charges. So a cell is only compared with the cells of the packs that do the
same: charge, discharge, or rest. A pack with less than 3 A rests. In the
traces, the values of the same moment are compared.

The header and the wall display only have a warning for what stops or limits the
battery. That is every event of the inverter, a pack in the state
**Protection**, and four events of the system: an inverter fault, current
limiting, shutting down, and powered off.

When the battery does not answer, the card says since when. The traces, **API**,
and **Help** stay available.

## Sensors

The integration makes 194 sensors: 143 for a battery with two extra packs, and
17 for each of the packs 3, 4, and 5. Dynamis calculates 17 of the 143 itself;
see [Calculated Sensors](#calculated-sensors). Their entity IDs start with
`sensor.indevolt_api_`. The integration only reads; it does not change the
battery. It supports one battery.

### Time Schedule

The API of the battery is slow and accepts at most 60 keys in one request. The
integration sends one request at a time, with at most 30 keys. How often it
reads a value depends on its group. Change the intervals in the settings of the
integration (the gear icon):

| Group  | Default   | Setting                | Values                                                                               |
| :----- | :-------- | :--------------------- | :----------------------------------------------------------------------------------- |
| Fast   | 5 seconds | 3 to 60 seconds        | Power, charge, current, solar inputs, and states                                     |
| Normal | 1 minute  | 30 seconds to 15 min   | Energy, temperatures, voltages, events, and the charge and the state of each battery |
| Slow   | 1 hour    | 10 minutes to 24 hours | Serial numbers, firmware, health, and settings                                       |

- After a timeout the last value stays, and the integration tries again. After
  two timeouts in a minute it reads the fast values every 10 seconds for five
  minutes.
- The sensors become unavailable when the battery does not answer for three
  minutes. The integration then tries again every 30 to 60 seconds.
- The button **Refresh all values** reads everything at once, also the slow
  values. It is under **Configuration** on the page of the device
  `Indevolt API`.
- **Download diagnostics** gives a file with the number of requests and
  failures, the times of the last answer and the last failure (ISO 8601, UTC),
  the model and the firmware, and the last values, without the address, the MAC
  address, and the serial numbers.

### Values to Know

The operating mode of a solar input reads two keys. Firmware V0D.00.23 and newer
uses 26910 to 26913, and older firmware uses 7119, 7124, 7126, and 7127. The
documentation of Indevolt has the codes 1000 to 1011 for the new keys, but the
battery gives the codes 1 to 9 of the old keys. The sensor knows both. It also
has 7 as **Standby** and 8 as **Fault**, the other way around than the
documentation, because a panel without power gives 7. The card does not show
this sensor.

`sensor.indevolt_api_pv_generation_total_kwh` holds the total in Wh, as the
battery reports it, although its unit is kWh. The card shows it in kWh. Divide
it by 1000 when you use it in your own dashboards.

There are no sensors for the charging time and the discharging time that the
battery reports itself (keys 11019 and 11020). It gives 9999 minutes when it
does not know the time, and its discharging time runs until 0%, not until the
reserve. Use `sensor.indevolt_api_battery_time_remaining_historical_data`
instead. Up to v0.10.0 Dynamis had these two sensors; an update removes them.

There is no sensor for the AC input and the AC output of today, because their
keys are not known.

### Devices

Home Assistant shows the battery as devices, each with its own sensors. The
system, the master battery, and the battery packs have a serial number and a
firmware; the battery does not report these for the other parts:

| Device                          | Holds                                                                                            |
| :------------------------------ | :----------------------------------------------------------------------------------------------- |
| `Indevolt API`                  | The system: the charge, the energy, and settings                                                 |
| `Indevolt API - Master Battery` | The battery in the main unit                                                                     |
| `Indevolt API - Battery Pack 1` | An extra battery pack; one device for each pack that is installed                                |
| `Indevolt API - Inverter`       | The power, the frequency, and the input limit of the inverter                                    |
| `Indevolt API - Grid`           | The voltage and the frequency of the grid, charging from it, the P1 meter, and the feed-in limit |
| `Indevolt API - AC`             | The AC input and the AC output: the power, the energy, and the limit                             |
| `Indevolt API - Solar`          | The total of all solar inputs: the power and the energy                                          |
| `Indevolt API - Bypass`         | The bypass socket: the state, the power, and the energy, also off-grid                           |
| `Indevolt API - MPPT 1`         | A solar input; one device for each of the four                                                   |

- The model, the firmware, and the MAC address of the system come from
  `Sys.GetConfig` of the battery. Dynamis reads them as often as the slow
  values, so a firmware update shows by itself.
- The parts in the main unit have its model, such as `SolidFlex 2000`. The
  battery does not report the model of the battery packs, so Dynamis finds it
  with the total capacity: `SFA1800` or `PFA2000`. It shows `Battery Pack` when
  the packs differ, or when the main unit is not a SolidFlex 2000.
- Facts about the hardware, the health, the settings, and the firmware are under
  **Diagnostic**.
- In a new installation nine sensors are off, because few users need them, or
  because they change every few seconds and only repeat other values: the
  charging power, the discharging power, the solar production power, the
  conversion loss, the operating mode of the four solar inputs, and the depth of
  discharge (DoD) of the master battery, which the battery always reports as 0%.
  Turn them on in the settings of the sensor. After an update your sensors stay
  on, and the card does not need these.
- The names of the sensors are in English or Dutch, as Home Assistant itself.
  The entity IDs are always in English. The names of the devices are only in
  English.
- The icon of a status follows its state: you see whether the battery charges or
  discharges, and whether there is an event. The icon of a charge shows the
  level. An icon that you chose yourself stays.
- The voltages of the batteries and their cells show two decimals, because a
  small difference between the cells matters. Home Assistant shows other
  voltages without decimals. You can change this in the settings of a sensor.
- Home Assistant puts the name of the device before the name of a sensor, also
  before a name that you gave the sensor yourself. Change the name of a device
  on its page when you want other names. The entity IDs and the history stay.

Up to v0.9.0 the sensors had no device. After the update some names look a
little different:

| Up to v0.9.0                                            | Now                                                |
| :------------------------------------------------------ | :------------------------------------------------- |
| `Indevolt API - Battery Power`                          | `Indevolt API Battery Power`                       |
| `Indevolt API - PV Output`                              | `Indevolt API - Solar PV Output`                   |
| `Indevolt API - P1 Meter Power`                         | `Indevolt API - Grid P1 Meter Power`               |
| `Indevolt API - Maximum AC Output Limit`                | `Indevolt API - AC Maximum Output Limit`           |
| `Indevolt API - Off-grid Bypass Output (daily Wh)`      | `Indevolt API - Bypass Off-grid Output (daily Wh)` |
| `Indevolt API - Master Battery Bypass Input (daily Wh)` | `Indevolt API - Bypass Input (daily Wh)`           |
| `Indevolt API - PV Production Power` (template)         | `Indevolt API - Solar Production Power`            |

Since v0.12.0 Home Assistant itself names a sensor that is just a voltage, a
current, or a power. In English three names changed a little:
`Inverter Apparent power`, `Inverter Reactive power`, and
`Inverter Power factor`.

### Calculated Sensors

The battery does not report every value. Dynamis has 17 sensors for them with
two extra packs. They ask nothing extra of the battery. They use the
calculations of the [card](#calculated-values), so both show the same values.
Each one is at the device that it is about:

| Device                                                | Sensors                                                              | Diagnostic                                                                                                                                                                |
| :---------------------------------------------------- | :------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Indevolt API`                                        | Charging power, discharging power, and the time that remains as text | The time that remains in minutes, completion time, usable energy, conversion loss, inverter efficiency, round trip of the DC and the AC, remaining days, and the end date |
| `Indevolt API - Master Battery` and each battery pack | Power                                                                |                                                                                                                                                                           |
| `Indevolt API - Solar`                                | Production power, as a negative number                               | Performance of the panels                                                                                                                                                 |

Open the settings of the integration (the gear icon), and select **Calculated
values**:

| Setting                    | Default   | Meaning                                                                                                                              |
| :------------------------- | :-------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| Language of the texts      | Automatic | English or Dutch. Automatic is the language of Home Assistant                                                                        |
| Solar power on MPPT 1 to 4 | 0 W       | The installed power of the panels on each solar input. An input with 0 does not count, and without panels the performance is unknown |
| Battery life               | 8000      | The charge cycles in the life of the battery, with one cycle a day                                                                   |

- Four sensors have a text: the time that remains, the completion time, the
  usable energy, and the end date. All users see the same language. An
  automation that compares such a text has to use the right language; use the
  sensor in minutes when you can.
- When a value of the battery is missing, the sensors that need it are unknown.
- The efficiency of the inverter is the power that comes out ÷ the power that
  goes in. The power to the home (AC output) always counts as power that comes
  out, and while the battery charges, so does the power into the battery. Up to
  v0.12.0 the power to the home did not count while the battery charged, so the
  sensor was too low then. The history keeps those values.
- While the battery waits, the efficiency of the inverter is unknown, the
  minutes are 0, and the time that remains and the completion time are `N/A`
  (`N.v.t.` in Dutch). With a full battery, the completion time is
  `Fully charged` (`Volledig geladen`).
- The time that remains can differ a little from the card, because each
  calculates it at its own moment.
- The conversion loss can be negative for a moment, because the battery does not
  measure all values at the same time. The card shows a dash then.
- The round trip of the AC is too high when solar panels are connected, because
  the solar energy also leaves through the AC output.

`Battery Usable Energy Status` shows the energy above the reserve, such as
`2.44 kWh`. When the charge is low, at the reserve, or full, it has a text. The
first row that fits counts:

| Charge                  | English             | Dutch                |
| :---------------------- | :------------------ | :------------------- |
| 5% and lower            | `Battery Offline`   | `Accu offline`       |
| 7% and lower            | `Shutdown Imminent` | `Schakelt bijna uit` |
| 10% and lower           | `Critical Energy`   | `Kritiek laag`       |
| 15% and lower           | `Low Energy`        | `Bijna leeg`         |
| At or below the reserve | `Backup Reserve`    | `Noodreserve`        |
| 100%                    | `Fully Charged`     | `Volledig geladen`   |

### Battery Packs

The integration reads only the battery packs that are installed. It finds a new
pack within about a minute, and makes its device and its sensors.

After an [upgrade from v0.7.1 or earlier](#upgrade-from-v071-or-earlier) you can
have sensors of packs that you do not have. They are unavailable. To remove
them, open the settings of the integration, and select **Remove sensors of
battery packs that are not installed**. This also removes the devices of those
packs.

### Automations

This automation tells you when the battery is almost full:

```yaml
alias: The home battery is almost full
triggers:
  - trigger: numeric_state
    entity_id: sensor.indevolt_api_battery_soc_total
    above: 95
actions:
  - action: persistent_notification.create
    data:
      title: Home battery
      message: >
        The battery is at {{ states("sensor.indevolt_api_battery_soc_total")
        }}%.
```

And this one when the battery does not answer for ten minutes:

```yaml
alias: The home battery does not answer
triggers:
  - trigger: state
    entity_id: sensor.indevolt_api_battery_operating_state
    to: unavailable
    for: "00:10:00"
actions:
  - action: persistent_notification.create
    data:
      title: Home battery
      message: The battery does not answer. Check its network connection.
```

`sensor.indevolt_api_battery_operating_state` is `Standby`, `Charging`, or
`Discharging`.

### Known Limitations

- Dynamis only reads. It cannot change a setting of the battery.
- It supports one battery.
- Home Assistant finds the battery only when both are in the same part of the
  network, because the message of the battery (mDNS) does not go further.
- The names of the devices are only in English.
- The API is slow. When another program reads the same battery at the same time,
  such as another integration, timeouts are likely.
- [Values to Know](#values-to-know) lists the values that are missing or that
  differ from the documentation.

### Troubleshooting

| Problem                                       | What to do                                                                                                                                                |
| :-------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "The battery does not answer" during setup    | Check the address, and check that the local API is on in the Indevolt app, with the protocol HTTP                                                         |
| All sensors are unavailable                   | Check that the battery is on and in the network. Did its address change, and does Dynamis not find the new one? Use **Reconfigure**                       |
| Values are late, or the log shows timeouts    | Stop other programs that read the battery, or make the intervals longer in the settings                                                                   |
| The sensors of a battery pack are unavailable | Do you not have this pack? See [Battery Packs](#battery-packs)                                                                                            |
| The card is not in the list, or it is old     | [Reload the browser](#reload-the-browser) without its cache. Look in **Settings**, **System**, **Repairs** for a message about an old card                |
| Something else                                | Turn on [Debug Logging](#debug-logging), select **Download diagnostics**, and [open an issue](https://github.com/homelab-alpha/dynamis/issues/new/choose) |

### Debug Logging

Dynamis uses the five levels of Home Assistant, and `TRACE` below them:

| Level      | Shows                                                                                                                         | By default |
| :--------- | :---------------------------------------------------------------------------------------------------------------------------- | :--------- |
| `CRITICAL` | The time schedule stopped after an error in the program. Reload Dynamis                                                       | Visible    |
| `ERROR`    | The battery does not answer for an hour, or an error in the program while reading                                             | Visible    |
| `WARNING`  | The battery does not answer for three minutes, or a sensor is not taken over                                                  | Visible    |
| `INFO`     | Dynamis starts or stops, the battery answers again or has a new address, a new battery pack, or sensors taken over or removed | Hidden     |
| `DEBUG`    | Every request, and every decision of the schedule                                                                             | Hidden     |
| `TRACE`    | Every key with its value                                                                                                      | Hidden     |

`FATAL` is another name for `CRITICAL`, and the log always shows `CRITICAL`.

For a question or a bug report, let the log show every request:

1. Open **Settings**, **Devices & services**, **Dynamis**.
2. Open the menu with the three dots, and select **Enable debug logging**.
3. Wait until the problem happens, or select the button **Refresh all values**.
4. Select **Disable debug logging**. The browser downloads the log.

To see the start of Home Assistant too, add this to `configuration.yaml`:

```yaml
logger:
  logs:
    custom_components.dynamis: debug
```

This can be every level of Home Assistant: `info` shows everything except the
requests and the decisions of the schedule.

`TRACE` shows every key with its value, for example to compare them with the
documentation of Indevolt. Home Assistant does not know this level, so it has a
logger of its own, which **Enable debug logging** does not turn on. Add
`custom_components.dynamis.trace: debug` to `logs`, or turn it on without a
restart with the action `logger.set_level`:

```yaml
action: logger.set_level
data:
  custom_components.dynamis.trace: debug
```

Turn it off again with the same action and the level `info`.

Every line has a sentence, and then the facts as `name=value`:

```none
2026-12-29 13:41:40.215+01:00 DEBUG (MainThread) [custom_components.dynamis] Read the battery: event=read outcome=success group=fast keys=28 duration_s=0.21
```

| Event                   | Tells                                                                                      |
| :---------------------- | :----------------------------------------------------------------------------------------- |
| `schedule`, `packs`     | The requests of each group, and the extra battery packs                                    |
| `read`                  | An answer, with its time and the keys without a value, or why it failed                    |
| `read_info`             | The model and the firmware, or why they could not be read                                  |
| `values`                | The keys of an answer with their values, only at the level `TRACE`                         |
| `start`, `stop`         | Dynamis starts or stops                                                                    |
| `stopped`               | The time schedule stopped after an error in the program                                    |
| `connection`            | The battery does not answer for three minutes or an hour, or it answers again              |
| `interval`              | The fast values are read less often after timeouts, or as before                           |
| `divide`, `full_size`   | A request that keeps failing is divided, or gets its full size again                       |
| `unknown_code`          | The battery gives a code that Dynamis has no text for                                      |
| `refresh`, `pack_found` | The button is pressed, or a new battery pack is found                                      |
| `takeover`              | The RESTful or template sensors are taken over, or a sensor is still in use                |
| `test_sensors_removed`  | The sensors with a temporary name are removed                                              |
| `sensors_removed`       | The sensors of battery packs that are not installed, or of an earlier version, are removed |
| `address_changed`       | Dynamis uses a new address of the battery                                                  |
| `connection_test`       | The battery does not answer when it is added, or at an old or a new address                |

The times have the form of ISO 8601, with the time zone. Dynamis does not log
the address, the MAC address, and the serial numbers, and it logs the measured
values only at the level `TRACE`. The file can hold lines of other integrations,
so read it before you share it.

## Register Scanner

[`scripts/indevolt_register_scanner.sh`](./scripts/indevolt_register_scanner.sh)
asks the battery for a range of keys and writes the answers to a Markdown table.
It needs `curl`, `jq`, and Bash 3.2 or higher, so it also works on macOS. A full
scan takes almost two hours; Ctrl+C stops it and keeps the keys that were read.

```bash
bash scripts/indevolt_register_scanner.sh --host 192.168.1.100:8080 --end 100
```

| Option             | What it does                    | Default            |
| :----------------- | :------------------------------ | :----------------- |
| `-H`, `--host`     | Address and port of the battery | None, required     |
| `-s`, `--start`    | First key                       | `0`                |
| `-e`, `--end`      | Last key                        | `65000`            |
| `-b`, `--batch`    | Keys in one request, at most 60 | `50`               |
| `-i`, `--interval` | Seconds between two requests    | `5`                |
| `-t`, `--timeout`  | Seconds before a request stops  | `3`                |
| `-o`, `--output`   | File for the results            | `register_keys.md` |
| `-h`, `--help`     | Shows the help of the script    | —                  |

More about the API:
[`docs/indevolt_api_curl_examples.md`](./docs/indevolt_api_curl_examples.md)
tests it with cURL.

> [!CAUTION]
>
> The results of the scanner and of cURL can hold the serial numbers of your
> battery. Remove them before you share the results.

## Development

The source of the card is in `src/`: plain scripts that share one scope, in the
order of `src/build_order.txt`. The build joins them into
`custom_components/dynamis/frontend/dynamis_card.js`, which is committed. The
integration is the Python in `custom_components/dynamis/`.

```bash
npm ci                          # install the dev tooling
npm run build                   # build the card from src/
npm run build:check             # fail when the built card does not match src/
npm run test:smoke              # test the built card in a browser; needs Chromium
npm run test:integration        # test the integration; needs Python 3.12
npm run lint                    # Prettier, textlint, conflict markers
```

The tooling needs the Node.js version in `engines` in `package.json`, and the
build needs Python 3. Install Chromium for the test with
`npx playwright-core install chromium`, or set `CHROMIUM_PATH` to an installed
one. The rules for the design are in
[`docs/design_guidelines.md`](./docs/design_guidelines.md).

## Project Structure

```treeview
dynamis/
├── .claude/                                     # Claude Code project settings
│   └── settings.json                            # Shared permissions for Claude Code
├── .github/                                     # GitHub-specific configuration and automation
│   ├── DISCUSSION_TEMPLATE/                     # GitHub Discussions templates
│   │   ├── announcements.yml                    # Template for announcements
│   │   ├── feature-request.yml                  # Template for feature requests
│   │   ├── feedback.yml                         # Template for feedback
│   │   ├── help-support.yml                     # Template for help and support
│   │   └── q-a.yml                              # Template for Q&A
│   ├── ISSUE_TEMPLATE/                          # GitHub issue templates
│   │   ├── accessibility_report.yml             # Template for accessibility barriers
│   │   ├── bug_report.yml                       # Template for bug reports
│   │   ├── config.yml                           # Issue template configuration
│   │   ├── i18n_issue.yml                       # Template for translation & localization
│   │   └── security_report.yml                  # Template for security issues
│   ├── branding/                                # Logos, icons, and brand guide
│   │   ├── brand_guide.md                       # Brand guide of Dynamis
│   │   ├── favicon.svg                          # Favicon
│   │   ├── icon_dark.svg                        # App icon (dark tile)
│   │   ├── icon_light.svg                       # App icon (light tile)
│   │   ├── logo_dark.svg                        # Logo (dark backgrounds)
│   │   ├── logo_light.svg                       # Logo (light backgrounds)
│   │   ├── logo_tagline_dark.svg                # Logo with slogan (dark)
│   │   ├── logo_tagline_light.svg               # Logo with slogan (light)
│   │   ├── mark_dark.svg                        # Mark (dark backgrounds)
│   │   ├── mark_light.svg                       # Mark (light backgrounds)
│   │   ├── social_preview.png                   # GitHub social preview, 1280×640 px
│   │   └── social_preview.svg                   # Source of the GitHub social preview
│   ├── docs/                                    # Repository style guide (not project docs)
│   │   ├── code_style_and_standards_guides.md   # Coding standards and style guidelines
│   │   ├── conventional_commits_cheatsheet.md   # Quick reference for commit messages
│   │   └── conventional_commits_flowchart.svg   # Flowchart to choose the commit type
│   ├── linters/                                 # Configuration files for Super Linter
│   │   ├── .checkov.yaml                        # Infrastructure-as-code security rules
│   │   ├── .gitleaks.toml                       # Gitleaks secret scanning configuration
│   │   ├── .markdown-lint.yml                   # Markdown linting rules
│   │   ├── .powershell-psscriptanalyzer.psd1    # PowerShell static analysis rules
│   │   ├── .textlintrc                          # Terminology linting rules (textlint)
│   │   ├── .yaml-lint.yml                       # YAML linting rules
│   │   ├── actionlint.yml                       # GitHub Actions workflow linting rules
│   │   └── zizmor.yml                           # zizmor: reviewed exceptions for workflows
│   ├── policies/                                # Internal policies and documentation
│   │   ├── ai_contribution_policy.md            # AI contribution policy (ENG-AI-001)
│   │   ├── github_actions.md                    # Workflow standards (ENG-CI-001)
│   │   ├── labels.md                            # Label color strategy and rules
│   │   ├── logs.md                              # Logging policies and practices
│   │   ├── review_process.md                    # Code review process
│   │   ├── security.md                          # Security policy
│   │   └── tests.md                             # Testing policy
│   ├── scripts/                                 # Repository tooling (not project code)
│   │   ├── announcement_body.py                 # Builds a release announcement from the form
│   │   ├── build.py                             # Builds the card from src/ into the integration
│   │   ├── copyright_year.py                    # Sets the copyright year of the holder to this year
│   │   ├── generate_badges.py                   # Renders the README badges as SVG files
│   │   ├── lint.sh                              # Local lint (Prettier, textlint, conflict markers)
│   │   ├── pull_request_body.py                 # Builds a pull request description from the template
│   │   ├── setup_signing.sh                     # Configures API or GPG signing for Git operations
│   │   └── verify_signatures.sh                 # Verifies commit and tag signatures
│   ├── workflows/                               # GitHub Actions workflows
│   │   ├── badges.yml                           # Self-hosted README badges
│   │   ├── cleanup_actions.yml                  # Cache and run cleanup
│   │   ├── codeql.yml                           # CodeQL security analysis
│   │   ├── contributors.yml                     # Contributors list generator
│   │   ├── copyright_year.yml                   # Yearly copyright year update
│   │   ├── dependency_review.yml                # Dependency review
│   │   ├── hacs_validation.yml                  # HACS and Marketplace requirements
│   │   ├── issues.yml                           # Issue automation
│   │   ├── lint_pull_request.yml                # npm linting for pull requests
│   │   ├── lint_repository.yml                  # Super Linter
│   │   ├── manage_workflows.yml                 # Switches the other workflows on or off
│   │   ├── merge_conflicts.yml                  # Merge conflict detection
│   │   ├── milestone_manager.yml                # Milestone automation
│   │   ├── pull_request.yml                     # Pull request automation
│   │   ├── release_manager.yml                  # Release automation
│   │   ├── signing_test.yml                     # Test API-based commit and tag signing
│   │   ├── smoke_test.yml                       # Browser test of the card
│   │   ├── stale_issues_and_pull_requests.yml   # Stale issue management
│   │   ├── sync_labels.yml                      # Label synchronization
│   │   ├── unreproducible_issues.yml            # Unreproducible issue management
│   │   └── update_changelog.yml                 # Changelog entry for merged pull requests
│   ├── CODEOWNERS                               # Code ownership definitions
│   ├── labels.yml                               # Repository label definitions
│   ├── pull_request_template.md                 # Pull request template
│   ├── renovate.json                            # Renovate dependency automation
│   └── super_linter.env                         # Super Linter environment configuration
├── custom_components/dynamis/                   # The integration for Home Assistant
│   ├── brand/                                   # Icons for Home Assistant
│   ├── frontend/                                # The built card
│   └── translations/                            # English and Dutch texts
├── docs/                                        # Design guidelines, API examples, and pictures
├── scripts/                                     # Register scanner
├── src/                                         # Source of the card
│   ├── assets/                                  # Icons and the brand mark
│   ├── card/                                    # The card, one topic per file
│   ├── core/                                    # Version, defaults, sensors, limits, and colors
│   ├── editor/                                  # The visual editor
│   ├── i18n/                                    # English and Dutch texts
│   ├── styles/                                  # Styles of the card and the editor
│   ├── build_order.txt                          # The order in which the build joins the files
│   └── register.js                              # Registers the card in Home Assistant
├── tests/                                       # Browser test with a simulated battery
│   ├── helpers/                                 # The simulated battery and Home Assistant
│   └── integration/                             # Tests of the integration
│
├── .editorconfig                                # Editor settings (indent, line endings)
├── .gitignore                                   # Git ignore rules
├── .gitleaksignore                              # Gitleaks secret scanning allowlist
├── .npmrc                                       # npm supply-chain hardening
├── .pre-commit-config.yaml                      # Local pre-commit hooks (yamllint, markdownlint)
├── .prettierignore                              # Files excluded from Prettier formatting
├── .prettierrc                                  # Prettier configuration file
├── ACCESSIBILITY.md                             # Accessibility statement
├── CHANGELOG.md                                 # Project change history
├── CLAUDE.md                                    # Project rules for Claude Code
├── CODE_OF_CONDUCT.md                           # Contributor Covenant Code of Conduct
├── CONTRIBUTING.md                              # Contribution guidelines
├── CONTRIBUTORS.md                              # Auto-generated contributors list
├── GOVERNANCE.md                                # Project governance model
├── hacs.json                                    # Settings for the Home Assistant Marketplace
├── LICENSE                                      # Apache License 2.0
├── MAINTAINERS.md                               # Project maintainer list and process
├── NOTICE                                       # Attribution and license notice
├── package-lock.json                            # Locked versions of the dev tooling
├── package.json                                 # Dev tooling and scripts (build, lint, test)
├── README.md                                    # Primary repository documentation
├── ROADMAP.md                                   # Planned features and milestones
├── SECURITY.md                                  # Security policy and reporting guidelines
├── SUPPORT.md                                   # Support channels and response times
└── TERMS_OF_SERVICE.md                          # Terms of service
```

## CI/CD and Automation

The repository includes a comprehensive set of GitHub Actions workflows that run
automatically on push, pull request, and scheduled triggers.

### Workflows

| Workflow                             | Trigger                                | Purpose                                                                    |
| :----------------------------------- | :------------------------------------- | :------------------------------------------------------------------------- |
| `badges.yml`                         | Workflow run, daily, manual            | Renders the README badges to the `badges` branch                           |
| `cleanup_actions.yml`                | Weekly schedule, manual                | Cleans up old workflow runs and Actions caches                             |
| `codeql.yml`                         | Push, PR, weekly, manual               | CodeQL static analysis for security vulnerabilities                        |
| `contributors.yml`                   | Push to `main`, manual                 | Auto-generates `CONTRIBUTORS.md`                                           |
| `copyright_year.yml`                 | Yearly (1 January), manual             | Sets the copyright year of the holder to the current year                  |
| `dependency_review.yml`              | PR, manual                             | Reviews dependency changes for known vulnerabilities                       |
| `hacs_validation.yml`                | Push, PR, daily, manual                | Checks the HACS and Home Assistant Marketplace requirements                |
| `issues.yml`                         | Issue events, manual                   | Automates issue labeling and triage                                        |
| `lint_pull_request.yml`              | PR, weekly, manual                     | Runs `npm run lint` on the changed files, `npm audit`, and the build check |
| `lint_repository.yml`                | Push to `main`, manual                 | Runs Super Linter across the codebase                                      |
| `manage_workflows.yml`               | Manual                                 | Switches the other workflows on or off, one checkbox each                  |
| `merge_conflicts.yml`                | Push, PR                               | Detects merge conflicts in open pull requests                              |
| `milestone_manager.yml`              | Manual                                 | Automates milestone creation and lifecycle                                 |
| `pull_request.yml`                   | PR events, reviews, manual             | Pull request automation and validation                                     |
| `release_manager.yml`                | Manual                                 | Automates GitHub Releases                                                  |
| `signing_test.yml`                   | Manual                                 | Tests API-based commit and tag signing                                     |
| `smoke_test.yml`                     | Push to `main`, PR, manual             | Tests the card in a browser, and the integration in Home Assistant         |
| `stale_issues_and_pull_requests.yml` | Daily schedule, manual                 | Marks and closes stale issues and pull requests                            |
| `sync_labels.yml`                    | Push to `main`, manual                 | Synchronizes repository labels from `.github/labels.yml`                   |
| `unreproducible_issues.yml`          | Issue events, comments, weekly, manual | Manages issues that cannot be reproduced                                   |
| `update_changelog.yml`               | Every 8 hours, manual                  | Adds an entry to `CHANGELOG.md` for merged pull requests, except of bots   |

**Switching workflows on and off.** A workflow that is switched off does not
start, so it costs no Actions minutes. This matters in a private repository,
where some workflows cannot work (code scanning and the branch rules of a free
plan) and every run costs minutes. Open **Actions**, select **🎛️ Manage
Workflows**, and select **Run workflow**. Tick the workflows that must be on;
every other workflow is switched off. Run Manage Workflows again whenever you
want to change the list. With **Simulation** on, it only shows what would
change. The job summary lists the state before and after for each workflow. A
branch rule that requires the checks of a workflow that is off blocks every pull
request, because those checks never report.

All workflows follow the standards documented in
[`.github/policies/github_actions.md`](./.github/policies/github_actions.md),
including actions pinned to a commit SHA, concurrency controls, timeout limits,
and structured job summaries.

#### Approved Exceptions

The policy allows an external action or tool that is not on its list only with
the written approval of the owner, documented here. An action is pinned to a
full commit SHA, like every other action. The version of `playwright-core` comes
from `package-lock.json`.

| Action or tool        | Workflow              | Approved                  | Reason                                                             |
| :-------------------- | :-------------------- | :------------------------ | :----------------------------------------------------------------- |
| `hacs/action`         | `hacs_validation.yml` | Homelab-Alpha, 2026-12-27 | Required by the HACS catalog (`hacs/default`) for the Marketplace  |
| `npx playwright-core` | `smoke_test.yml`      | Homelab-Alpha, 2026-12-27 | Installs the Chromium that belongs to the locked `playwright-core` |

The repository setting **Actions permissions** must also allow `hacs/action@*`.

The README badges are not fetched from a third-party service. `badges.yml`
renders them with `.github/scripts/generate_badges.py` (Python standard library
only) and publishes the SVG files to the `badges` branch, which the README links
to through `github.com/<owner>/<repo>/raw/badges/`, which also works in a
private repository for signed-in viewers with access. The Super Linter and
CodeQL badges show the latest finished run on the default branch: passing or
failing. A workflow that exists but is turned off shows disabled. A workflow
that does not exist gets an empty badge, a transparent image, so the README
shows nothing and no broken image. Remove its badge line from this README when
you no longer need it. A cancelled or skipped run is ignored, and a workflow
without a finished run shows unknown. The workflow does not start on a push: it
starts when Lint Repository or CodeQL finishes, whatever the result (the
`workflow_run` trigger lists their names, so update it when you rename them),
and once a day. It creates the branch on its first run. The badges follow the
colors in [`.github/branding/brand_guide.md`](./.github/branding/brand_guide.md)
and switch to a dark variant with the system theme.

CodeQL analyzes the GitHub Actions workflows, the JavaScript of the card, and
the Python of the integration.

### Linting

Linting has two parts. Pull requests run `npm run lint`
(`lint_pull_request.yml`, `.github/scripts/lint.sh`): Prettier, textlint
terminology, and merge conflict markers, with the same configuration as Super
Linter. The same workflow checks the dev tooling with `npm audit`, and checks
that the built card matches `src/`. Pushes to `main` run the full
[Super Linter](https://github.com/super-linter/super-linter), configured through
`.github/super_linter.env`. The following linters are enabled by default: Bash,
Bash Exec, Checkov, ENV, GitHub Actions (actionlint and zizmor), Gitleaks, Git
merge conflict markers, JSON (Prettier), Markdown (Prettier), Natural Language
(textlint), Pre-commit, Renovate, and YAML (Prettier). Enable PowerShell in
`.github/super_linter.env` when the repository has PowerShell scripts.

Super Linter reads its configuration files from `.github/linters/`: the rules
for Checkov, Gitleaks, textlint, actionlint, zizmor, and PowerShell. The same
folder holds the rules for markdownlint and yamllint, which only the local
pre-commit hooks use. `zizmor.yml` lists the two reviewed `dangerous-triggers`
exceptions. To run zizmor by hand:
`zizmor --offline --config .github/linters/zizmor.yml .github/workflows`.

### Dependency Management

Dependency updates are managed by [Renovate](https://github.com/apps/renovate).
The configuration in `.github/renovate.json` includes security update
prioritization and a dependency dashboard. Updates are grouped by kind, and all
non-major npm updates arrive in one pull request. Nothing is automerged; a
maintainer reviews every update. Pull Request Automation does not put the pull
requests of Renovate back to draft. Pull requests are not limited to a schedule;
the time zone is Europe/Amsterdam. The one exception is the weekly refresh of
the lockfile, on Monday morning, which also updates the indirect dependencies.

## Policies and Standards

The repository includes internal policies that define how the project operates.
These are documented in `.github/policies/` and in root-level files:

| Document                                                                                               | Purpose                                              |
| :----------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| [`.github/policies/ai_contribution_policy.md`](./.github/policies/ai_contribution_policy.md)           | Rules for AI-assisted contributions and code agents  |
| [`.github/policies/github_actions.md`](./.github/policies/github_actions.md)                           | Workflow structure, security, and logging standards  |
| [`.github/policies/labels.md`](./.github/policies/labels.md)                                           | Label naming, color strategy, and usage rules        |
| [`.github/policies/logs.md`](./.github/policies/logs.md)                                               | Logging conventions for workflows and scripts        |
| [`.github/policies/review_process.md`](./.github/policies/review_process.md)                           | Code review stages, criteria, and merge strategy     |
| [`.github/policies/security.md`](./.github/policies/security.md)                                       | Security scanning and vulnerability management       |
| [`.github/policies/tests.md`](./.github/policies/tests.md)                                             | Testing standards, structure, and conventions        |
| [`.github/docs/code_style_and_standards_guides.md`](./.github/docs/code_style_and_standards_guides.md) | Coding style guidelines and Prettier configuration   |
| [`.github/docs/conventional_commits_cheatsheet.md`](./.github/docs/conventional_commits_cheatsheet.md) | Quick reference for commit messages and PR titles    |
| [`GOVERNANCE.md`](./GOVERNANCE.md)                                                                     | Project governance model and decision-making process |
| [`MAINTAINERS.md`](./MAINTAINERS.md)                                                                   | Maintainer roles, responsibilities, and current list |

## Working with Claude

Project rules and conventions for Claude Code live in
[`CLAUDE.md`](./CLAUDE.md): the commands, the working agreement, and the
repository conventions, including the pull request template
(`.github/pull_request_template.md`). The shared settings are in
[`.claude/settings.json`](./.claude/settings.json). The code style guide is in
[`.github/docs/code_style_and_standards_guides.md`](./.github/docs/code_style_and_standards_guides.md),
so a session on any computer follows the same rules.

## Known Issues

The Homelab-Alpha team strives to provide a seamless experience. Below are any
known bugs, limitations, or issues you might encounter. This section is updated
regularly.

### Currently Being Addressed

No known issues at this time.

If you discover a bug or experience an issue not listed here, please
[open an issue on GitHub](https://github.com/homelab-alpha/dynamis/issues/new/choose).

## Contributing

> [!IMPORTANT]
>
> Contributions are not accepted for now. When release v1.0.0 is published,
> contributions are very welcome.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidelines, branch
naming conventions, commit message format, and the review process. AI-assisted
contributions follow the
[AI Contribution Policy](./.github/policies/ai_contribution_policy.md).

## Support

For setup questions, troubleshooting, and general help, see
[SUPPORT.md](./SUPPORT.md).

## Accessibility

Our accessibility goals, the known limitations, and how to report a barrier are
described in [ACCESSIBILITY.md](./ACCESSIBILITY.md).

## Security

To report a security vulnerability, please follow the process described in
[SECURITY.md](./SECURITY.md). Do **not** report security issues via public
GitHub issues or discussions.

## Roadmap

Planned features, milestones, and the long-term direction of the project are
documented in [ROADMAP.md](./ROADMAP.md).

## License

This project is licensed under the **Apache License 2.0**. See the
[LICENSE](./LICENSE) and [NOTICE](./NOTICE) files for the full license text and
attribution requirements.
