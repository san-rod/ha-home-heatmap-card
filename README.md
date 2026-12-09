# Home Heatmap Card

A Home Assistant dashboard card that shows your house **from above as a live temperature map**. Each room is coloured by its sensor, and the temperature is estimated between sensors: it flows through doorways but stops at walls. The ground around the house takes the colour of the **outside temperature**. Air conditioners, heaters, towel rails and fireplaces are drawn on the plan and **animate when they are on**. A control panel shows the house average and lets you switch devices on and off.

![Tablet layout](screenshot-tablet.png)

<img src="screenshot-phone.png" alt="Phone layout" width="320">

## Features

- **Floor plan from above.** Use your own plan image; the card draws the walls and windows on top and tints the plan with the temperature. Supports any number of floors, with tabs and an "All" view.
- **Heat map.** A continuous surface from blue (cold) to red (warm), estimated between sensors along paths through the house: heat flows freely through doorways and slowly through walls. Rooms without a sensor are estimated from their neighbours. A slider goes from *flat colour per room* to *fully estimated*.
- **Outside temperature.** The ground around the house and any terraces are coloured with the outdoor temperature, and a marker shows it on the legend.
- **Averages.** House average (weighted by room area), per-floor averages and the outside temperature.
- **Devices.** AC units, heaters, towel rails and fireplaces animate on the plan when on: airflow from the AC (orange when heating, blue when cooling), heat waves from heaters, flames and glow in the fireplace. An AC that is on but idle is shown in amber.
- **Controls.** On/off switch for each device and − / + target temperature for climate entities.
- **Responsive.** On a tablet or wide screen the plan is on the left and the controls on the right; on a phone the plan is on top and the controls below.
- **Visual editor.** Drag sensors and devices into place and pick entities from lists; devices snap to the nearest wall.
- **Interaction.** Tap a room, label or device to open its more-info dialog. Double-tap to zoom in, drag to pan, tap the target button to recentre.
- **Languages.** Portuguese and English, chosen automatically from your Home Assistant language.
- No external dependencies: one JavaScript file.

## Installation

### Marketplace (Home Assistant 2026.11 and later)

1. Open **Settings → Marketplace**.
2. Choose **Add from link** and paste the URL of this repository.
3. Install **Home Heatmap Card** and reload the browser.

### HACS (before 2026.11)

1. HACS → ⋮ → **Custom repositories**.
2. Paste the URL of this repository, category **Dashboard**.
3. Install **Home Heatmap Card** and reload the browser.

### Manual

1. Copy `home-heatmap-card.js` to `/config/www/`.
2. **Settings → Dashboards → ⋮ → Resources → Add resource**: URL `/local/home-heatmap-card.js`, type **JavaScript module**.
3. Reload the browser.

## Quick start

```yaml
type: custom:home-heatmap-card
outside_sensor: sensor.outside_temperature
floors:
  - name: Ground floor
    rooms:
      - name: Living room
        sensor: sensor.living_temperature
        humidity: sensor.living_humidity
        rect: [0, 0, 5, 4]          # x, y, width, depth in metres
      - name: Kitchen
        sensor: sensor.kitchen_temperature
        rect: [5, 0, 3.5, 4]
    openings:
      - { type: door, position: [5, 2], width: 0.9 }
      - { type: window, position: [2.5, 0], width: 1.6 }
    devices:
      - type: ac
        name: Living room AC
        entity: climate.living_room
        position: [0, 2]            # on the left wall…
        facing: right               # …blowing into the room
```

A complete two-floor example is in [`example-two-floors.yaml`](example-two-floors.yaml).

In a **Sections** dashboard the card uses the full width. It switches to the side-panel layout automatically when it is at least 760 px wide.

## Visual editor

Open the card's editor and choose **Show visual editor**:

- **Tap** a temperature label or a device on the plan (or in the lists below it) to select it.
- **Drag** a label to where the sensor really is. **Drag** a device to its wall: it snaps to the nearest wall and turns to face into the room.
- Pick the **temperature and humidity sensors** of each room, and the **entity** (AC, switch…) and optional **power sensor** of each device, from searchable lists.
- **Add device** puts a new device in the middle of the floor; drag it into place. **Delete this device** removes it.
- Under **General**: outside temperature sensor, fixed colour scale and room names.

Room outlines, walls and windows are edited in the code editor.

## Drawing your floor plan

- **Coordinates are in metres.** The origin `(0, 0)` is the top-left corner of the plan image; `x` goes to the right and `y` goes down.
- `width` and `depth` of a floor are the real size the image covers.
- Put images in `/config/www/` (for example `/config/www/home/ground.png`) and reference them as `/local/home/ground.png`.
- The best image is a plan **without walls**, with light furniture outlines: the card draws the walls in dark grey on top. If your image already has walls, set `draw_walls: false` and still describe the walls (`walls` or rooms + `openings`) so the heat does not cross them.
- **No access to `/config/www`?** Any of these works for `image`:
  - **Media panel** (recommended): **Media → My media → Manage → Add media** (administrator rights needed), then `image: media-source://media_source/local/ground.png`. The card asks Home Assistant for a signed link, like the built-in Picture card does. Files in *My media* are only visible to logged-in users.
  - **Embedded image**: `image: data:image/png;base64,…`. Best for small images (under about 50 KB); a PNG reduced to a few dozen colours is usually enough for a floor plan.
  - **Any other URL**: `/local/…`, `https://…`, or any other `media-source://` address.
- **Walls** can be given in two ways:
  - **generated from the rooms**: every room edge becomes a wall (outer walls thicker); use `openings` to cut doors and windows into them;
  - **explicit** rectangles in `walls: [[x, y, width, height], …]` and `windows: [[x, y, width, height], …]`, useful when you trace an existing drawing.
- **Finding coordinates:** set `edit_mode: true`, then tap anywhere on the plan to see its `x` and `y`.
- Rooms without a sensor are still coloured, estimated from their neighbours. In fact the whole area enclosed by the outer walls is coloured, even parts that are not described as a room; rooms are only needed where you want a sensor label or a name.

## Options

### Card

| Option | Default | Description |
| --- | --- | --- |
| `floors` | required | List of floors (see below). |
| `outside_sensor` | – | Outdoor temperature entity. Colours the ground and terraces, adds an "Outside" chip and a legend marker. |
| `min_temp` / `max_temp` | `19` / `24` | Everything below `min_temp` is fully blue, everything above `max_temp` fully red. |
| `colors` | `['#6d9ef0', '#ee6658']` | Colours of the scale, from cold to warm (two or more). |
| `scale` | `fixed` | `auto` makes the scale follow the current readings instead. |
| `min_span` | `4` | Smallest range (°C) of the automatic scale. |
| `wall_resistance` | `2.5` | How much walls slow the heat between rooms (1 = not at all). |
| `smoothing` | `1.0` | Softness of the surface, in metres. Higher = wider, gentler transitions. |
| `spread` | `1.5` | How far each sensor reaches (lower = reaches further). |
| `estimate` | `1` | Starting position of the *estimated between sensors* slider (0 = flat per room, 1 = fully estimated). |
| `remember_estimate` | `true` | Remember the slider position on each device. |
| `average` | `area` | `area` weights rooms by their size, `simple` gives every room the same weight. |
| `average_entity` | – | Use this entity as the house average instead of calculating it. |
| `title` | – | Replaces the "House average" label. |
| `layout` | `auto` | `auto`, `side` (plan left, controls right) or `stacked` (plan on top). |
| `height` | `560` | Card height in px for the side layout. |
| `plan_height` | auto | Plan height in px for the stacked layout. |
| `view` | `all` | Floor shown first: `all` (every floor) or a floor index such as `0`. |
| `controls` | `true` | Show the control panel. |
| `show_humidity` | `true` | Show humidity on room labels. |
| `show_room_names` | `false` | Show room names on the plan labels. |
| `device_labels` | `active` | Labels next to devices: `active`, `all` or `none`. |
| `outside_ground` | `true` | Colour the ground around the house. |
| `outside_opacity` | `0.5` | Strength of the ground colour. |
| `outside_chip` | `true` | Show the "Outside" chip on the plan. |
| `draw_walls` | `true` | Draw walls and windows (can also be set per floor). |
| `edit_mode` | `false` | Tapping the plan shows coordinates instead of opening entities. |

### Floor

| Option | Description |
| --- | --- |
| `name` | Floor name, shown on the tabs. |
| `image` | Plan image (optional): a URL, a `media-source://` address or a `data:` image. |
| `width`, `depth` | Size in metres covered by the image. Calculated from the rooms when omitted. |
| `rooms` | List of rooms. |
| `devices` | List of devices. |
| `openings` | Doors and windows for generated walls: `{ type: door \| window, position: [x, y], width }`. |
| `walls`, `windows` | Explicit rectangles `[x, y, width, height]`. When `walls` is present, walls are not generated. |
| `outdoor` | Terraces and balconies, as rectangles `[x, y, width, height]` or point lists: coloured with the outside temperature. |
| `draw_walls` | Per-floor override. |

### Room

| Option | Description |
| --- | --- |
| `name` | Room name. |
| `sensor` | Temperature entity (`sensor.*` or `climate.*`, which uses `current_temperature`). |
| `humidity` | Humidity entity (optional). |
| `rect` | `[x, y, width, depth]`, or… |
| `points` | …a polygon `[[x, y], …]` for L-shaped and other rooms. |
| `sensor_position` | Where the sensor is (and where its label goes). Defaults to the centre of the room. |
| `include_in_average` | `false` to leave the room out of the averages. |

### Device

| Option | Default | Description |
| --- | --- | --- |
| `type` | `ac` | `ac`, `heater` (also `radiator`, `towel`) or `fireplace` (also `stove`). Portuguese names work too. |
| `name` | – | Display name. |
| `entity` | – | Entity that says whether it is on and that the switch controls. |
| `power_entity` | – | Power sensor: the device counts as on above `threshold` watts. |
| `threshold` | `5` | For `power_entity` or a numeric `entity`. |
| `on_states` | – | Custom list of states that mean "on". |
| `mode` | – | Fixed mode for non-climate ACs: `heat`, `cool`, `dry`, `fan_only`, `auto`. |
| `position` | – | `[x, y]` on the wall, in metres. |
| `facing` | `down` | Direction it points into the room: `up`, `down`, `left`, `right`. |
| `rotation` | – | Angle in degrees instead of `facing` (clockwise, 0 = facing down). |
| `size` | per type | Width in metres. |
| `offset` | auto | Distance from the wall line. |
| `control` | `true` | `false` hides the on/off switch. |

**When is a device on?**
- `climate.*`: on when its state is not `off`. If `hvac_action` is `idle`, it is shown as idle (amber, no airflow). The colour follows `hvac_action`/mode: heating in orange, cooling in blue.
- `switch.*`, `light.*`, `fan.*`, `input_boolean.*`: on when `on`.
- `sensor.*` (numeric): on above `threshold`.
- `power_entity` takes priority when set.

**Controls** call `climate.turn_on` / `climate.turn_off` / `climate.set_temperature` for climate entities, and `homeassistant.turn_on` / `homeassistant.turn_off` for the others.

## How the estimate works

The plan is divided into a 10 cm grid. For each sensor the card calculates the distance to every point of the house along paths through the rooms; passing through a wall counts as a longer way (`wall_resistance`). Each point gets a weighted average of the sensors (closer sensors count more), blended with the room's own reading using the slider, and the result is smoothed into a continuous surface. Distances are calculated once when the card loads; temperature updates only recolour the grid.

## License

MIT
