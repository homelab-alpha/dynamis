# Design Guidelines

How the Dynamis card looks and behaves. Every change of the interface follows
this document. When a rule changes, change it here in the same pull request.

These are the rules of Dynamis itself. No other card or document adds to them.
They describe the design of v0.13.0. Where this document says nothing, the
[Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines)
decide.

## Principles

1. **The state in one look.** The top of the card answers three questions: how
   full is the battery, what is it doing, and when is it ready. The technique
   behind it stands below.
2. **Hide what is not there.** A battery pack that is not installed does not
   show. A value that is not known shows an en dash (–), never a zero.
3. **Show what is measured.** The card does not hide or correct a measurement.
   The view Data shows the sign and the value of the sensor.
4. **Every number has a name.** A value never stands alone, and its unit is
   always there.
5. **One look.** The street and the wall display have the same blocks, light,
   and colors. The tiles below them are calm.
6. **One file, no dependencies.** Plain JavaScript in a Shadow DOM, with SVG
   that the card draws itself. No libraries, web fonts, or pictures, and no
   requests to the internet.
7. **Everything has a default.** The card works without any option.

## Views

| View      | Shows                                                    | Default |
| :-------- | :------------------------------------------------------- | :------ |
| Dashboard | The street, and all present values in tiles              | On      |
| Traces    | The past in charts, with a calendar                      | On      |
| Data      | Every sensor in a table                                  | Off     |
| API       | The numbers of the interfaces, compared with the sensors | Off     |
| Help      | The words of the card, with an explanation               | Off     |

- The header holds the logo, the title, and the views. It stays on top while the
  page scrolls. The state and the charge stand above the street, so the header
  does not repeat them.
- A wall display is not a view. The option `kiosk` turns it on, and it has no
  header and no buttons.

## Typography

System font stack: `-apple-system`, `BlinkMacSystemFont`, `SF Pro Text`,
`system-ui`, `Segoe UI`, `Roboto`, `Helvetica Neue`, `sans-serif`. No web fonts.
Numbers have tabular figures (`font-variant-numeric: tabular-nums`), so a value
does not move when it changes.

| Token       | Size (rem) | Use                                                     |
| :---------- | :--------- | :------------------------------------------------------ |
| `--t-soc`   | 4.5        | The charge above the street; 3.75 below 640 px          |
| `--t-total` | 1.5        | Totals, and the title of a message                      |
| `--t-when`  | 1.375      | The time at which the battery is full or at its reserve |
| `--t-title` | 1.1875     | Titles of a tile, and values in a row of values         |
| `--t-value` | 1.0625     | Values in a tile, and the title of the card             |
| `--t-body`  | 1          | Text, titles of a chart, and input fields               |
| `--t-row`   | 0.9375     | Rows of a list, the views, and explanations             |
| `--t-label` | 0.875      | Buttons, names of values, and table cells               |
| `--t-foot`  | 0.8125     | Axes, hints, and the smallest text                      |

- Weight 600 is for values, titles, and buttons. Weight 400 is for names and
  text. The clock of the wall display has weight 300.
- Smaller than `--t-foot` is only allowed for the energy below a day in the
  calendar: 0.75 rem.
- An input field has at least 1 rem. With smaller text, Safari on iPhone zooms
  in on the page.
- Text in an SVG has a size in pixels of the card, so it does not shrink with
  the picture.

## Color

All colors are tokens for light and dark (`DYNAMIS_TOK`). Never use a raw color
outside the token tables. With the color scheme `auto`, `label`, `label2`, and
`surface` follow the theme of Home Assistant.

### Text and Surfaces

| Token     | Light     | Dark      | Use                                    |
| :-------- | :-------- | :-------- | :------------------------------------- |
| `label`   | `#111113` | `#ffffff` | Values and titles                      |
| `label2`  | `#56565b` | `#b4b4b9` | Names, units, and explanations         |
| `surface` | `#ffffff` | `#1c1c1e` | The card                               |
| `group`   | `#f2f2f7` | `#2a2a2c` | Tiles and charts                       |
| `fill`    | `#e3e3e9` | `#3a3a3d` | Buttons, and the empty part of a bar   |
| `thumb`   | `#ffffff` | `#636366` | The chosen part of a segmented control |
| `sep`     | `#d3d3d9` | `#434347` | Lines between rows, and grid lines     |
| `accent`  | `#0062cc` | `#4da3ff` | Focus, links, a choice, and now        |

### Energy

Each source has one fixed color, in every view:

| Token    | Light     | Dark      | Use                                 |
| :------- | :-------- | :-------- | :---------------------------------- |
| `solar`  | `#946200` | `#ffd60a` | Solar power                         |
| `green`  | `#1b7a34` | `#30d158` | Battery, charging                   |
| `grid`   | `#7a4fd0` | `#b79cff` | Grid and inverter                   |
| `home`   | `#0072a1` | `#64d2ff` | AC output, bypass, discharging      |
| `orange` | `#b34700` | `#ff9f0a` | A value or an event that stands out |

- `charge` (`#bfe6c9` in light, `#1f6b38` in dark) is the filled part of a cell
  or a bar that holds a charge. It has a line of `green` on top, because the
  fill alone has too little contrast.
- Orange is only for something that stands out, never for a normal value.

### Packs and Solar Inputs

| Token | Light     | Dark      | Use           |
| :---- | :-------- | :-------- | :------------ |
| `p0`  | `#257de0` | `#338ced` | Main          |
| `p1`  | `#c93c7c` | `#e24d8b` | Pack 1        |
| `p2`  | `#a87000` | `#d28e05` | Pack 2        |
| `p3`  | `#009077` | `#00a888` | Pack 3        |
| `p4`  | `#6a4ce2` | `#9887ef` | Pack 4        |
| `p5`  | `#008a17` | `#0aac23` | Pack 5        |
| `m1`  | `#0f4a96` | `#6aabf1` | Solar input 1 |
| `m2`  | `#009c80` | `#00b894` | Solar input 2 |
| `m3`  | `#8a6cf0` | `#7a5cf0` | Solar input 3 |
| `m4`  | `#7a4a12` | `#a8713a` | Solar input 4 |

- The order was tested for color blindness; keep it. A pack keeps its color,
  also when another pack is not there.
- The lines of the packs also differ in their dashes (`DYNAMIS_DASH`).

### Interfaces

The view API marks a key with a color of its own: `several` (`#7b5100`,
`#ffb340`), `absent` (`#5d10a6`, `#b487ff`), and `extra` (`#045e92`, `#7bd0f9`),
in light and in dark. They were tested for color blindness; keep them. A number
that was tested is `green`.

### Contrast

- Text has at least 4.5:1, and a line, a bar, or an icon at least 3:1, against
  the surface on which it stands. Check light and dark.
- Text on `fill` is `label` or `label2`. The other colors do not reach 4.5:1
  there in both schemes.
- Orange text does not stand on `charge`: it has 4.0:1 in light and 3.2:1 in
  dark. Put the value next to it, on the tile.
- Some parts are faint on purpose, because they are the background of something
  else: the street of yesterday, the hours to come, and the grid lines.
- **A color never carries the meaning alone.** Every part has a name, and a
  direction, an icon, or a place as well.

## Layout

- The card has a radius of 22 px, a tile 18 px, a button 12 px, and the parts of
  a segmented control 10 px.
- A tile has 18 px of padding, and 14 px of room to the next tile. Below 640 px,
  they are 16 px and 10 px.
- Rows are at least 44 px high, with a line of 1 px between them.
- The width of the card counts, never the width of the screen. The card uses
  container queries.
- The tiles stand on a grid of twelve columns:

| Width of the card | Layout                                                             |
| :---------------- | :----------------------------------------------------------------- |
| Above 980 px      | Three tiles in a row; the list of charts stands next to the charts |
| 641 to 980 px     | Two tiles in a row; the list of charts is a row above the charts   |
| 640 px or less    | One tile in a row                                                  |
| Below 560 px      | A house in the street is two hours                                 |

- The packs fill their rows: with 1, 2, 4, or 5 packs, the tiles are wider
  instead of leaving a hole.
- The options `display_mode_desktop` and `display_mode_touch` choose between
  `auto`, `compact`, and `regular`. Compact has 14 px of padding and lower
  charts. A touchscreen is found with `pointer: coarse`.
- The card has to look right at about 500 px too, the width in the dialog of
  Home Assistant.
- Use logical properties (`margin-inline-start`), so a language from right to
  left works.

## Blocks and Light

The street and the wall display are drawn from the same kind of blocks, seen
from above at an angle. Light comes from above, so the top of a block is the
lightest side and the right side the darkest. A thin edge separates two sides of
the same color.

| Part  | Street, light | Street, dark | Wall display, light | Wall display, dark |
| :---- | :------------ | :----------- | :------------------ | :----------------- |
| Top   | `#ffffff`     | `#6a6d76`    | `#ffffff`           | `#4a4c52`          |
| Front | `#d9dce4`     | `#43464e`    | `#dfe1e7`           | `#2c2e33`          |
| Side  | `#bcc0cb`     | `#2a2c31`    | `#c3c6cf`           | `#1e2024`          |

The blocks of the street are a little lighter in dark, because they are much
smaller.

- **Light means energy.** A lit window is charge or use, and a beam is power.
  Something without power has no light.
- Behind the blocks is a soft pool of light, from the middle to the edges. There
  are no other gradients.
- The sun and the moon have no glow.

## Street

The street shows the charge of today, with a house for each hour.

- The height of a house is the average charge of its hour. A row of two lit
  windows is a full 10% of the charge.
- The house of now has the present charge, a white roof edge in dark and a black
  one in light, and the time above it. The other houses of today have a green
  edge.
- The hours to come are faint houses with green windows, up to the moment at
  which the battery is full or at its reserve. An hour that is not known has no
  house.
- The street of yesterday stands behind it, dark and without light.
- The charge has two decimals, and a full battery is 100%. Below that, it never
  shows as 100: 99.996% is 99.99%. The packs have whole numbers.
- The sun shows by day and the moon at night, one at a time, next to the values.
  The moon has its real phase. The sky has five kinds, from sunny to heavy
  clouds. It follows the weather sensor of Home Assistant, or the solar power
  when there is none. In doubt, it is sunny.
- The weather stands next to the sky: the temperature, and the word below it.

## Tiles

- A tile has a title of one or two words, and one subject.
- A bar below a value shows its part of a whole. It is 5 px high, in the color
  of the source. A full bar is the total, 100%, or the highest value of today;
  the text next to it says which one.
- A part of 0 W stays visible, so a tile keeps its height while the power
  changes. The one exception is a device on the bypass: it only has a part while
  it takes power.
- The best angle of the panels is a drawing of a panel at that angle, with the
  number below it. The angle of the present season has a background.

## Wall Display

- The battery stands in the middle as a tower: the inverter on top, and a layer
  for the main unit and each pack. The panels, the home, the grid, and the
  bypass stand around it, with their values next to them.
- Light runs over the floor in the direction of the power. The line is thicker
  with more power, and gray without power. The direction is also there in words.
  Lines that come together are one line with one thickness, and their lights
  move in step.
- A line has as few turns as possible, and no part of the picture stands in
  front of it. The solar inputs come together next to their panels and go into
  the battery as one line, and the line of the grid goes around the mast.
- The color of a line says where the power comes from: `solar` from the panels,
  `grid` from the grid, and `home` from the battery. Power of the sun that goes
  back to the grid is `green`. The line from the battery to the home is `solar`
  while the solar inputs give more than the battery itself. With
  `solar_first: battery`, that is only so with a full battery.
- A line on the side of the battery runs down to the packs while they charge,
  and up while they discharge. The power of the roof runs over the wall to the
  home, beside the windows.
- Only lines have light that moves. The panels and the charge of a pack are
  still, so the picture stays calm.
- All power goes through the home: the grid has no line to the battery. The sun
  feeds the home, then the battery, and then the grid, and the grid feeds the
  home, and then the battery. While the battery charges over the home, their
  line has the color of the sun or of the grid, whichever gives the most. A
  value of the meter around 0 has no light and no direction, because it changes
  all the time.
- More power makes the light run faster. With another pace it goes on from where
  it is. All lights take a step at the same moment, 30 times in a second, so a
  tablet has less work.
- With `real_size`, everything is in proportion to the home, where 23 is a
  meter. The battery is then too small for text, so its values stand in a list
  with a line to it.
- Next to a post, such as the bypass or the charger, the space to a lamp or a
  vehicle is the same in every picture. The panel of a microinverter looks like
  the other panels, and its line goes into a plug.
- The lights of the neighbors and the routine of the home depend only on the
  time, so they do not change when the card draws again. Every window belongs to
  a room, and all windows of a room change together.
- Off is dim, without a word. `orange` is only for a value above a limit, and
  for the cross on the grid during a power cut.
- Everything scales with the width and the height of the screen, and fits in it
  without scrolling. On a wide screen the values stand next to the parts in the
  picture. On one that is higher than wide they stand below the picture, and on
  a small or a low one on the right of it. Text is at least 11 px.
- On a very wide screen the height decides the size, and the values stay near
  the parts.
- A shadow is a soft gradient, not a blur, because a blur is slow on a tablet.
- It is dark by default, because it is on all night.
- It shows only on a screen of which the shortest side is 600 px or more, about
  8 inches. A smaller screen shows the Dashboard.
- It has no buttons, because nobody stands next to it. It does not show the sun,
  the moon, or the angle of the panels.
- The homes, the garden, the vehicle, and the holidays are decoration. They
  never cover a value, and never look like a measurement. The option that turns
  them on says that they are a picture or a simulation.
- The weather never covers the battery, and it is behind or in front of the
  home. It is pale, so the values stay readable. Lightning flashes at most once
  in nine seconds, because flashes can be harmful.
- Decorations use their own colors, but not `orange` for something large, so a
  warning still stands out.

## Traces

- The parts of the battery stand below each other on one page, each with its
  name above its charts. So a thumb on a smartphone is enough to see everything.
  The name of a chart is its value, and the name above it says of which part it
  is.
- The list goes along with the page and opens the part that is on the screen. A
  choice in the list scrolls to that part. On a narrow card, the list is a row
  that stays below the header.
- The page never moves by itself: not with new values, and not when a chart gets
  higher because its values need a second line (`_keepPlace`).
- Every chart stands in a tile of its own. All charts have the same height, 168
  px, or 138 px in compact, and the same left and right edge. So one moment is
  at the same place in all of them.
- One chart has one unit. Two units are two charts, never two axes. The values
  of the axis stand on the left, next to the data and never on it.
- The names and the values stand above the chart, with the line or the block of
  their color. They are the latest values, or those of the chosen moment.
- Steps of a day or longer show energy, because the average power of a whole day
  says little. With `chart_style: auto`, they are bars, and shorter steps are
  lines with a soft area.
- A bar has at least 2.8 px of room (`DYNAMIS_BAR_PX`). With less, the chart
  becomes a line, until zooming in gives the room. A bar starts at zero.
- Charging goes up and discharging goes down, each in its own color. The solar
  inputs stand on top of each other.
- Voltages, temperatures, and the charts that compare the packs are always
  lines, because the bars of several packs would be too thin. Cell voltages and
  temperatures can have an average line, and labels at the highest and the
  lowest value.
- The charts of the SoC and the DoD have two dotted lines: the reserve, and the
  charge at which the battery stops. Both are gray, because the line of a pack
  can be orange and dotted.
- An axis has a few round values, and never more decimals than the values of its
  chart.
- A line stops where there is no data. It never bridges a gap.
- A value of zero has a line. The power of the battery is one line: green above
  zero, blue below, and gray on zero. With bars, a step of zero has a flat gray
  bar.
- A chosen moment is a thin line in every chart. There is no callout, because a
  finger hides it, and it hides the chart. Now is a line in `accent`.
- While another period loads, the previous one stays, dimmed.
- All charts zoom together, with the gestures of the history of Home Assistant.
  The wheel alone always scrolls the page. There are no options for zoom.
- In the calendar, the background of a day has one color, from light to full
  with more energy: `home`, `green`, or `solar`. A day without data cannot be
  chosen.

## Tables

- Names stand on the left and numbers on the right. A table scrolls sideways
  inside its own tile, never the whole page.
- Cell voltages and energy in kWh have two decimals. A long time is in years,
  months, and days.
- The unit is in the name of the row when a table has more than one column with
  values, and next to the value otherwise.
- In the view API, a number stands in a small frame in the color of its state. A
  key that is the same, or that is confirmed (`DYNAMIS_API_CONFIRMED`), has no
  frame. Every state also has a button with its name, and a text for screen
  readers.
- The name at Indevolt, the type, and the access stand in small text below the
  name of the row, so a table keeps two columns on every screen.
- The view Help has a word and its explanation in each row. A word is the same
  translation that the other views show. Explain a new word in one or two short
  sentences.

## Attention

- A value that stands out is orange, with a warning sign. The limits are the
  options `limit_*`; `README.md` lists them.
- On a cell, the orange value stands below the cell, because orange is hard to
  read on its green fill.
- A list on the Dashboard says what stands out, and why. A value that is orange
  without an explanation is not allowed.
- Only what stops or limits the battery also shows in the header and on the wall
  display.
- A message says what happened and what the user can do, in plain words. It does
  not apologize, and it does not show a code without its meaning.
- An empty card is never blank. There is a message for: loading, no sensors, no
  answer, no data, and no history.

## Controls

- Every control is at least 44 px high on a touchscreen, and 38 px with a mouse.
- The buttons of the views are a navigation (`nav`), and each one is a tab stop.
- A segmented control is for two to four short choices, and also for the steps
  and the number of packs. A list is for more. It is one tab stop; the arrow
  keys, Home, and End choose an option.
- A tap on a value opens its chart in the traces. A value without a chart opens
  the history of Home Assistant. Something that does nothing does not look like
  a button.
- The calendar needs two taps for a period. The arrows go one period back or
  forward.
- A new value changes only the texts and attributes that differ
  (`dynamisPatch`). The scroll position of the page, the focus, and the text of
  a filter stay. Replacing a part with `innerHTML` makes the page jump to the
  top in Safari and in the app on iPhone, iPad, and Mac.

## Motion

- Motion shows something: the direction of the power, a switch that turns, or
  loading. The decorations of the holidays are the only exception, and they have
  their own option.
- Nothing slides in or fades in when the card opens.
- When the card draws again, an animation goes on where it was.
- With `prefers-reduced-motion`, nothing moves, and nothing gets lost: the
  direction of the power is there in words.

## Visual Editor

- The editor has a menu with pages, in the order in which somebody sets up the
  card: battery, general, dashboard, traces, warnings, wall display, and
  holidays. A page has small groups with a title.
- A search field finds every option, in the language of the user.
- A switch is for on or off, a segmented control for a few choices, a list for
  more, a slider for a percentage, and a field with its unit for a number.
- An option that depends on another one shows only while that one is on, below
  it and a little to the right.
- An option has a name in a few words, and a hint of one short sentence.
- A wrong value gets an orange edge and a text that says what is allowed. It
  never reaches the card.
- The menu shows how many options of a page are changed, and every page can go
  back to its defaults.

## Accessibility

- The card works with a keyboard. The focus is a line of 2 px in `accent`, with
  2 px of room. Escape closes what is open, or goes back one step.
- Every control has a role and a name. A choice has `aria-pressed`,
  `aria-current`, or `aria-checked`, and something that opens `aria-expanded`.
- The street, the wall display, and every chart have a text with the same
  message, such as the charge, the state, and the direction of the power. A
  screen reader reads that text, not the parts of the drawing.
- An icon next to a text is `aria-hidden`.
- A state that changes is a `role="status"`, but not every new value, because a
  screen reader would never stop.
- Honor `prefers-color-scheme`, `prefers-contrast`, `prefers-reduced-motion`,
  and `forced-colors`.
- [`ACCESSIBILITY.md`](../ACCESSIBILITY.md) holds the goals for all
  repositories.

## Language

- English is the default and the fallback, and Dutch is complete. Every visible
  text is in both languages, also for a screen reader.
- Write SoC, SoH, and DoD. A name of Indevolt stays as it is.
- Dates and numbers follow the language of the user. A time has 24 hours, unless
  `time_format` or the profile says otherwise.
- Use sentence case and plain words. A name in a tile fits on one line.

## Icons and Brand

- Icons are drawn for Dynamis on a grid of 24 px, with lines and round ends
  (`src/assets/icons.js`). A new icon follows the same style.
- The logo and its colors are in
  [`brand_guide.md`](../.github/branding/brand_guide.md). The accent of the
  brand is for the logo only; the card uses the tokens above.
- Do not use the logo or the colors of Indevolt.

## Tried and Removed

So that nobody builds them again:

- The modes Standard and Advanced, and the view Schematic.
- The sun and the moon on one line with the time, and a glow around them.
- One large chart with buttons, values next to each chart, steps with a flat
  top, and a zoom for every chart on its own.

## Checklist for a Change

- [ ] Uses tokens and the type scale; no raw colors or sizes.
- [ ] Looks right in light and dark, in English and Dutch, and at 320, 402, 500,
      760, 920, and 1100 px wide; a wall display at 1276, 1500, and 1920 px.
- [ ] Contrast is at least 4.5:1 for text, and 3:1 for lines and icons.
- [ ] Works with a keyboard, a screen reader, and less motion.
- [ ] A new option has a default, a row in the editor, a name and a hint in two
      languages, validation, a line in the header comment, a row in `README.md`,
      and a test.
- [ ] `npm run test:smoke` and `npm run lint` pass.
- [ ] `README.md` and this document are up to date.
