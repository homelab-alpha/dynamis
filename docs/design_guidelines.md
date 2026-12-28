# Design Guidelines

How the Dynamis card looks and behaves. Every change of the interface follows
this document. When a rule changes, change it here in the same pull request.

Dynamis follows the design guidelines of
[Kairos](https://github.com/homelab-alpha/kairos/blob/main/docs/design_guidelines.md),
so both cards look the same on one dashboard. That document holds the rules for
the typography, the layout, the controls, the editor, and the accessibility.
This document holds only what Dynamis adds.

## Principles

1. **Two modes, one look.** Standard answers three questions: how full is the
   battery, what is it doing, and when is it ready. Advanced shows the technique
   behind it. Both use the same header, tiles, and colors.
2. **Hide what is not there.** A battery pack that is not installed does not
   show. A value that is not known shows an en dash (–), never a zero.
3. **Show what is measured.** The card does not hide or correct a measurement.
   The data view shows the sign and the value of the sensor.

## Color

The text, surface, and control colors are the same as in Kairos (`DYNAMIS_TOK`).
Each energy source has one fixed color, in every diagram:

| Token    | Light     | Dark      | Use                                 |
| :------- | :-------- | :-------- | :---------------------------------- |
| `solar`  | `#946200` | `#ffd60a` | Solar inputs                        |
| `green`  | `#1b7a34` | `#30d158` | Battery, charging                   |
| `grid`   | `#7a4fd0` | `#b79cff` | Grid and inverter                   |
| `home`   | `#0072a1` | `#64d2ff` | AC output, bypass, discharging      |
| `orange` | `#b34700` | `#ff9f0a` | A value or an event that stands out |

A color never carries the meaning alone: every part has a name and an icon, and
every line has a direction and a text for screen readers.

## Diagrams

- An arrow points in the direction of the power. A dashed line has no power
  (below 5 W).
- The schematic has two buses. The solar inputs and the battery are on the DC
  bus; the grid, the AC output, and the bypass are on the AC bus. The inverter
  connects them.
- With less room the parts stand below each other, with short arrows and the
  power in words. The standard mode does this below 720 px, the schematic below
  900 px. The width of the card counts, not of the screen.
- A diagram is made of HTML, so the text scales and stays selectable for
  assistive technology.

## Traces

- Every chart stands in a tile of its own. The tiles have the same left and
  right edge, so one moment is at the same place in all of them.
- A chart grows in height with the width of the card, so a wide card has no flat
  charts. All charts have the same height, and so do their tiles. Only a wall
  display has fixed heights, because it does not scroll. There, a name and its
  value stand on one line, and in the mode `kiosk` the tiles differ a little:
  only the first one has the label of now, and only the last one has the times.
- The name of a value stands above it in its own color, and the value is large.
  Small values, such as those of the packs, have a key. The time of the values
  stands in the corner, except when the label of now already tells it.
- One chart has one unit. Two units are two charts, never two axes. The values
  of the axis stand on the left, next to the data and never on it.
- Power, solar, and charge are bars. A higher bar has more color, but the height
  carries the value, so the palest bar still has 60% of its color.
- A bar fills its whole step, from line to line, with 1 pixel between two bars.
  That is the same after zooming in.
- A bar has at least 2.8 pixels of room (`DYNAMIS_BAR_PX`). With less, the chart
  becomes a smooth line with a soft area, until zooming in gives the room.
- A chosen moment shows its values in every tile. The chosen bar keeps its color
  on a light column, and the other bars become paler. In a line chart, a thin
  line marks the moment. There is no callout, because a finger hides it, and it
  hides the chart.
- Now is a blue line with a label, the same as in Kairos. It stands at the exact
  time. In steps of a day or longer it stands in the middle of the bar of now,
  so that bar is never in the future.
- A line ends with a dot at the latest value. After zooming in, the values above
  the charts and the dot are those of the last step that shows.
- Only the cells and the temperature can have an average line and labels at the
  highest and the lowest value. In the charts with bars, they say little. The
  value of the average stands above the chart, with the same dashes as the line.
  After zooming in, they are those of the part that shows.
- The cell voltage has two decimals, as many as the battery reports. An axis
  never has more decimals than the values of its chart.
- A bar starts at zero. The cells are a band from the lowest to the highest
  cell, because their difference is small. Temperatures are always lines,
  because the bars of several packs would be too thin.
- Charging goes up and discharging goes down, each in its own color. The reserve
  is a dashed line.
- The packs have the colors `p0` to `p5` (main unit first) and their own dashes
  (`DYNAMIS_DASH`), so the lines differ without their color. A pack keeps its
  color, also when another pack is not there. The order was tested for color
  blindness; keep it.
- The solar inputs have the colors `m1` to `m4`. They stand on top of each other
  in bars, without dashes, so every two of them differ for color blindness.
- A line stops where there is no data. It never bridges a gap.
- While another period loads, the previous one stays, dimmed.
- A period has three steps, and the middle one or the calmest one is the
  default. A day is different: today opens with 1 minute, and another day with 5
  minutes. Steps of a day or longer show energy, because the average power of a
  whole day says little. A step that Home Assistant no longer keeps has no
  button.
- A quarter has dates below the charts, and a year has months.
- The calendar is the same as in Kairos. The bar below a day has one color, from
  light to full with more energy: `home`, `green`, or `solar`.
- A test with one large chart and buttons did not stay.
- Values next to each chart, steps with a flat top, and a zoom for every chart
  on its own did not stay either.
- Zoom works as in the history of Home Assistant 2026.12: the same gestures, and
  a bar below the charts that shows only while they are zoomed. All charts zoom
  together. The wheel alone always scrolls the page. There are no options for
  zoom.

## Display Modes

The same modes and options as in Kairos. `display_mode_desktop` (mouse) and
`display_mode_touch` (touchscreens, found with `pointer: coarse`) choose the
mode; `display_mode_kiosk` replaces both when `kiosk` is on. `auto` picks the
mode from the width of the card, not of the screen.

| Mode      | When (auto)                             | Scale `--s` | Padding | Notes                                  |
| :-------- | :-------------------------------------- | :---------- | :------ | :------------------------------------- |
| `compact` | below 720 px                            | 1           | 16 px   | Parts below each other                 |
| `regular` | 720 px and above; to 1024 px on a kiosk | 1           | 20 px   | Controls in one row                    |
| `large`   | kiosk only: 1024 to 1600 px             | 1.25        | 28 px   | Side column when the diagram fits      |
| `kiosk`   | kiosk only: above 1600 px               | 1.5         | 32 px   | The same, largest type, and no buttons |

The side column holds the summary and the tiles. When the diagram does not fit
next to it, and in the other views, everything stands below each other. Only the
standard mode and the schematic have tiles. In the traces, the summary stands in
one row next to the title, and the charts have the full width.

## Tables

- Cell voltages have two decimals. A long time is in years, months, and days.
- The unit is in the row label when a table has more than one value column, and
  next to the value otherwise.
- Energy in kWh always has two decimals, in the tiles and in the tables.
- The API key is the last column, in the secondary color.
- The view **API** has the numbers of the interfaces. Its first list,
  **Tested**, compares the keys of the sensors with the documentation of
  Indevolt, which is leading. A key stands in a small capsule in the color of
  its state: `several`, `wrong`, `absent`, or `extra`. A key that is the same,
  or that is confirmed (`DYNAMIS_API_CONFIRMED`), has no capsule. The colors
  were tested for color blindness; keep them. Every state also has a button with
  its name, and a text for screen readers.
- A table with a column for every pack fits on a smartphone, with smaller text.
- The view **Help** has a table with a word and its explanation in each row, and
  no head. A word is the same translation that the other views show. Explain a
  new word there in one or two short sentences, in English and Dutch
  (`src/core/help.js`).
- A value that stands out is orange. The limits are the options `limit_*`;
  `README.md` lists them.

## Interaction

- A tile, a part of the schematic, and a value in a table are buttons. They open
  the history of the sensor in Home Assistant.
- The mode and the view are segmented controls. Each is one tab stop; the arrow
  keys, Home, and End choose an option.
- **API** and **Help** are views to look something up. The card does not start
  in them, and a wall display in the mode `kiosk` does not have them.
- A new value changes only the texts and attributes that differ
  (`dynamisPatch`). The scroll position of the page, the focus, and the text of
  the filter stay. Replacing a part with `innerHTML` makes the page jump to the
  top in Safari and in the app on iPhone, iPad, and Mac.

## Checklist for a Change

- [ ] Uses tokens and the type scale; no raw colors or sizes.
- [ ] Looks right in light and dark, in English and Dutch, and at 320, 402, 500,
      760, 920, and 1100 px wide; on a kiosk at 1276, 1500, and 1920 px.
- [ ] Contrast is at least 3:1 for lines and icons, and 4.5:1 for text.
- [ ] `npm run test:smoke` and `npm run lint` pass.
- [ ] `README.md` and this document are up to date.
