# Home Heatmap Card

A Home Assistant dashboard card that shows your house **from above as a live temperature map**. Each room is coloured by its sensor, and the temperature is estimated between sensors: it flows through doorways but stops at walls. The ground around the house takes the colour of the **outside temperature**. Air conditioners, heaters, towel rails and fireplaces are drawn on the plan and **animate when they are on**. A control panel shows the house average and lets you switch devices on and off.

![Tablet layout](screenshot-tablet.png)

<img src="screenshot-phone.png" alt="Phone layout" width="320"> <img src="screenshot-rooms.png" alt="Temperatures card with graphs" width="320">

## Features

- **Floor plan from above.** Use your own plan image; the card draws the walls and windows on top and tints the plan with the temperature. Supports any number of floors, with tabs and an "All" view.
- **Heat map.** A continuous surface from blue (cold) to red (warm), estimated between sensors along paths through the house: heat flows freely through doorways and slowly through walls. Rooms without a sensor are estimated from their neighbours. The `estimate` option goes from *flat colour per room* (0) to *fully estimated* (1).
- **Outside temperature.** The ground around the house and any terraces are coloured with the outdoor temperature.
- **Averages.** House average (weighted by room area), per-floor averages and the outside temperature.
- **Devices.** AC units, heaters, towel rails and fireplaces animate on the plan when on: the AC flap opens and closes, its grille moves and air flows out (orange when heating, blue when cooling); heaters glow with a wave running through their fins; the fireplace shows flames. A pulsing outline marks every device that is on, and an AC that is on but idle pulses slowly in amber.
- **Humidity map.** A **Temperature / Humidity** switch next to the legend turns the whole map into a humidity map (dry in amber, humid in blue).
- **Sun on the façades.** While the sun is up, the outside walls it is shining on are marked in yellow on the plan, in real time (grey and dashed when it is cloudy).
- **Efficiency.** A separate card shows how long the house and each room keep their heat and how much the sun warms each room, measured whenever the room's devices are off.
- **Linked cards.** Switching between temperature and humidity, or choosing a floor, changes every card of the house on the page at once.
- **Controls.** On/off switch for each device and − / + target temperature for climate entities.
- **Responsive.** On a tablet or wide screen the plan is on the left and the controls on the right; on a phone the plan is on top and the controls below.
- **Separate cards.** Put the plan, the devices and the room temperatures on separate cards if you prefer (see below).
- **Room history.** The temperatures card shows one tile per room with a 24 h graph, switchable between **temperature and humidity**. Vertical lines mark when the room's AC, heater or fireplace was **switched on** (solid) and **off** (dashed), and bands show when the **sun was on that side of the room** (yellow), when it was there but **cloudy** (grey), and the **night**.
- **Sun and compass.** A compass next to the legend shows North, today's **sunrise and sunset** directions and times, and where the sun is now. In the visual editor you drag the compass to orient the plan.
- **Visual editor.** Drag sensors and devices into place and pick entities from lists; devices snap to the nearest wall.
- **Interaction.** Tap a room, label or device to open its more-info dialog. Double-tap to zoom in, drag to pan, double-tap again to zoom back out.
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

## Separate cards

The same file also adds two list cards. **They only need the `type` line**: they find the floor plan card on your dashboards and use its rooms, devices and settings (including `north`). If you change the plan card, they follow.

```yaml
type: custom:home-heatmap-devices-card   # devices with switches and target temperature
```

```yaml
type: custom:home-heatmap-rooms-card     # house average and a graph for every room
```

You can still add options of their own under `type` (for example `hours_to_show: 48` or `metric: humidity`); they take priority over the plan card's settings. If you have no plan card, give them their rooms and devices yourself, with or without floors:

```yaml
type: custom:home-heatmap-rooms-card
title: Temperatures
outside_sensor: sensor.outside_temperature
rooms:
  - { name: Living room, sensor: sensor.living_temperature, humidity: sensor.living_humidity }
  - { name: Kitchen, sensor: sensor.kitchen_temperature }
```

To show only the plan on the main card, add `controls: false` (or switch off *Show the panel* in the visual editor).

### Temperatures card with graphs

`home-heatmap-rooms-card` shows one tile per room, like a sensor card: name, current value and a graph of the last 24 hours (`hours_to_show`). A **Temperature / Humidity** switch at the top changes every tile and the average (temperature is selected by default; set `metric: humidity` to start on humidity, or `metric_toggle: false` to hide the switch).

On each graph:

- **Solid vertical line** (orange): a device of that room was switched on. The time it stayed on is lightly shaded.
- **Dashed grey line**: it was switched off.
- **Yellow band at the top**: the sun was shining on a side of the room that faces outside. A lighter band means partly cloudy.
- **Grey band at the top**: the sun was on that side but it was cloudy.
- **Darker background**: night, from sunset to sunrise (today's times are in the legend).

**Tap a graph** to make it bigger: it spreads across the card with times and values, you can slide a finger over it to read the temperature at any moment, and it lists when each device of the room was on. Tap it again to make it small. Tapping the name or value opens the sensor.

The icons in the corner of each tile are the room's devices: filled when on, outlined when off. The letters next to the room name (`S W`…) are the sides of the room that face outside.

**Which devices belong to a room?** Devices placed on the plan belong to the room they point into (or the nearest room, if they sit on a wall). To choose it yourself, pick the **Room** of the device in the visual editor, or write `room: Kitchen` on the device (`room: none` for no room), or `devices: [climate.ac_kitchen]` on the room.

**Sun.** The card calculates the sun's position from your Home Assistant location, so it needs to know where North is on your plan:

- easiest: open the visual editor and **drag the compass** next to the legend until N points to North (or type the angle under *General*);
- or in YAML: `north: 0` (North is up), `north: 90` (right), `180` (down), `270` (left), or any angle in degrees;
- or say where the sun rises or sets on the plan: `sunrise: right`, `sunset: left` (approximate: the sun rises in the East);
- or, for a room without an outline, list its outside walls: `facades: [S, W]`.

The sides of each room that face outside are found automatically from the plan. Clouds come from your weather entity (`weather.forecast_home`, or the first `weather.*` entity; choose another with `weather_entity`): *sunny* counts as sun, *partly cloudy* as half, anything else as cloudy. The list cards take `north` from the plan card.

### Efficiency card

```yaml
type: custom:home-heatmap-efficiency-card
```

Like the other list cards it only needs the `type` line. It reads the last 7 days of history (`days`) and shows, for the whole house and for every room with a temperature sensor:

- **Heat retention** (hours). How long the room keeps its heat. The card also says how many °C per hour it loses with a 10 °C difference to outside. Higher is better.
- **Solar gain** (°C per hour). How fast the room warms up from direct sun on its outside wall, and how many hours of direct sun that side gets per day.

**How it is measured.** Every time a room's devices have been off for more than an hour, at any time of day or night, the card looks at how the room's temperature changes, hour by hour. It fits one equation to all those hours:

    dT/dt = (T_out − T) / τ  +  b · (T_rest − T)  +  G · sun

- `τ` is the heat retention, set by what the room loses to the outside;
- `b` is the heat it exchanges with the rest of the house, so a cold room next to a heated one is not counted as well insulated;
- `G` is the solar gain, while the sun shines on one of the room's outside walls (half as much when it is partly cloudy, from the weather entity).

For the whole house the same is done with the average temperature, using the hours when every device was off. Rooms with little data, or where the equation does not fit the readings well (people, cooking, showers, open windows), are marked with `~`. Values are refreshed every 30 minutes (`efficiency_refresh`). The card needs `outside_sensor`, and `north` for the solar gain.

## Visual editor

Open the card's editor and choose **Show visual editor**:

- **Tap** a temperature label or a device on the plan (or in the lists below it) to select it.
- **Drag** a label to where the sensor really is. **Drag** a device to its wall: it snaps to the nearest wall and turns to face into the room.
- Pick the **temperature and humidity sensors** of each room, and the **entity** (AC, switch…) and optional **power sensor** of each device, from searchable lists.
- **Add device** puts a new device in the middle of the floor; drag it into place. **Delete this device** removes it.
- Under **General**: outside temperature sensor, fixed colour scale, room names and where North is on the plan.
- **Drag the compass** next to the legend to turn it until N points to North. The sunrise and sunset markers move with it.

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
| `outside_sensor` | – | Outdoor temperature entity. Colours the ground and terraces and shows the outside temperature in the panel. |
| `min_temp` / `max_temp` | `19` / `24` | Everything below `min_temp` is fully blue, everything above `max_temp` fully red. |
| `colors` | `['#6d9ef0', '#ee6658']` | Colours of the scale, from cold to warm (two or more). |
| `scale` | `fixed` | `auto` makes the scale follow the current readings instead. |
| `min_span` | `4` | Smallest range (°C) of the automatic scale. |
| `wall_resistance` | `2.5` | How much walls slow the heat between rooms (1 = not at all). |
| `smoothing` | `1.0` | Softness of the surface, in metres. Higher = wider, gentler transitions. |
| `spread` | `1.5` | How far each sensor reaches (lower = reaches further). |
| `estimate` | `1` | 0 = flat colour per room, 1 = fully estimated between sensors (values in between mix both). |
| `average` | `area` | `area` weights rooms by their size, `simple` gives every room the same weight. |
| `average_entity` | – | Use this entity as the house average instead of calculating it. |
| `title` | – | Replaces the "House average" label (or the "Devices" title on the devices card). |
| `layout` | `auto` | `auto`, `side` (plan left, controls right) or `stacked` (plan on top). |
| `floor_gap` | `0.35` | Space between floors on the plan, in metres. |
| `height` | `560` | Card height in px for the side layout. |
| `plan_height` | auto | Plan height in px for the stacked layout. |
| `view` | `all` | Floor shown first: `all` (every floor) or a floor index such as `0`. |
| `controls` | `true` | Show the control panel next to the plan; `false` shows only the plan. |
| `mode` | `full` | `full`, `plan`, `devices` or `rooms` (the list cards set this for you). |
| `show_humidity` | `true` | Show humidity on room labels. |
| `show_room_names` | `false` | Show room names on the plan labels. |
| `device_labels` | `active` | Labels next to devices: `active`, `all` or `none`. |
| `outside_ground` | `true` | Colour the ground around the house. |
| `outside_opacity` | `0.5` | Strength of the ground colour. |
| `draw_walls` | `true` | Draw walls and windows (can also be set per floor). |
| `edit_mode` | `false` | Tapping the plan shows coordinates instead of opening entities. |
| `north` | – | Where North points on the plan, in degrees clockwise from the top (`0` up, `90` right, `180` down, `270` left; `up`/`right`/`down`/`left` also work). |
| `sunrise` / `sunset` | – | Alternative to `north`: the side of the plan where the sun rises (East) or sets (West). |
| `compass` | `true` | Show the compass with sunrise and sunset next to the legend (when `north` is set). |
| `sun_map` | `true` | Mark the façades that have sun right now on the plan. |
| `outside_humidity_sensor` | – | Outdoor humidity entity: colours the ground around the house on the humidity map. |
| `sync` | `true` | Follow (and send) the temperature/humidity and floor choices of the other cards on the page. `false` makes this card independent. |
| `graphs` | `true` | Temperatures card: tiles with graphs. `false` shows the compact list. |
| `hours_to_show` | `24` | Hours shown in the graphs. |
| `history_refresh` | `5` | Minutes between history refreshes. |
| `days` | `7` | Efficiency card: days of history analysed (2–30; the Recorder keeps 10 days by default). |
| `efficiency_refresh` | `30` | Efficiency card: minutes between recalculations. |
| `metric` | `temperature` | Value shown first on the map and the temperatures card: `temperature` or `humidity`. |
| `metric_toggle` | `true` | Show the Temperature / Humidity switch. |
| `humidity_min` / `humidity_max` | `30` / `70` | Colour range of the humidity map and graphs. |
| `humidity_colors` | `['#e9b44c', '#3f8fe0']` | Colours of the humidity map and graphs, from dry to humid. |
| `sun` | `true` | Show sun, cloud and night bands on the graphs. |
| `weather_entity` | auto | Weather entity used for clouds; `false` ignores the weather. |
| `latitude` / `longitude` | from Home Assistant | Location used for the sun. |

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
| `devices` | Entities of the devices that heat or cool this room (for the graph lines). Normally found from the plan. |
| `facades` | Sides of the room facing outside, as compass points (`[S, W]`) or degrees. Normally found from the plan and `north`. `false` hides the sun bands for this room. |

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
| `room` | auto | Name of the room this device heats or cools (for the graph lines and the efficiency card). Normally found from its position; `none` for no room. Also in the visual editor. |

**When is a device on?**
- `climate.*`: on when its state is not `off`. If `hvac_action` is `idle`, it is shown as idle (amber, no airflow). The colour follows `hvac_action`/mode: heating in orange, cooling in blue.
- `switch.*`, `light.*`, `fan.*`, `input_boolean.*`: on when `on`.
- `sensor.*` (numeric): on above `threshold`.
- `power_entity` takes priority when set.

**Controls** call `climate.turn_on` / `climate.turn_off` / `climate.set_temperature` for climate entities, and `homeassistant.turn_on` / `homeassistant.turn_off` for the others.

**History** comes from the Recorder (`history/history_during_period`), so the room sensors, the devices and the weather entity must be recorded (they are by default).

## How the estimate works

The plan is divided into a 10 cm grid. For each sensor the card calculates the distance to every point of the house along paths through the rooms; passing through a wall counts as a longer way (`wall_resistance`). Each point gets a weighted average of the sensors (closer sensors count more), blended with the room's own reading using `estimate`, and the result is smoothed into a continuous surface. Distances are calculated once when the card loads; temperature updates only recolour the grid.

## License

MIT
