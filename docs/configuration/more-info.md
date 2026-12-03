# More-info Dialog

The more-info dialog provides an expanded view of an entity's details and controls. It opens automatically when a widget is long-pressed (unless disabled).

The dialog content is determined by the entity's domain:

| Domain                    | Content                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| `light`                   | Toggle, brightness slider, color temperature slider                                           |
| `climate`                 | Current temp, HVAC mode buttons, setpoint or heat-to/cool-to range controls, fan mode         |
| `number` / `input_number` | Large value display, slider, +/− buttons                                                      |
| `weather`                 | Current conditions, attributes, tabbed forecast (Daily / Hourly / Twice Daily)                |
| `media_player`            | Album art, track info, seekable progress, playback, volume, source and sound mode (see below) |
| everything else           | State display and history chart (if entity has a unit of measurement)                         |

A [custom view](resources.md#custom-more-info-views) added by a module resource can replace the view for a domain, or be picked per widget with `type`.

## Configuration

The `more_info` key on any widget customizes or disables the dialog:

```yaml
type: sensor
entity: sensor.living_room_temperature
more_info:
  title: Living Room Temperature
  chart_hours: 48
```

### Options

| Key                 | Type                      | Default         | Description                                                  |
| ------------------- | ------------------------- | --------------- | ------------------------------------------------------------ |
| `disabled`          | boolean                   | `false`         | Set to `true` to disable the dialog entirely                 |
| `type`              | string                    | by domain       | The view to show. See [Choosing the view](#choosing-the-view) |
| `entity_id`         | string                    | widget entity   | Show a different entity in the dialog                        |
| `title`             | string / map / expression | widget title    | Override the dialog header title                             |
| `subtitle`          | string / map / expression | widget subtitle | Override the dialog header subtitle                          |
| `header_background` | string / map / expression | —               | Override the header background color                         |
| `chart`             | `false`                   | enabled         | Set to `false` to hide the history chart for sensor entities |
| `chart_hours`       | number                    | `24`            | How many hours of history to show in the chart               |
| `chart_min`         | number                    | auto            | Y-axis minimum for the chart                                 |
| `chart_max`         | number                    | auto            | Y-axis maximum for the chart                                 |

## Choosing the View

`type` shows a different view than the entity's domain would. It takes one of the built-in views (`light`, `climate`, `number`, `weather`, `media_player` or `sensor`) or the name of a [custom view](resources.md#custom-more-info-views):

```yaml
type: sensor
entity: vacuum.downstairs
more_info:
  type: vacuum-map # registered by a module resource
```

A custom view doesn't need an entity, so a widget without one can still open its dialog. A built-in view does: without an entity, `type` falls back to `sensor`. If no module registers the custom view, the dialog shows the domain's usual view and lists a warning in the [Issues](issues.md) dialog.

## Media Players

A `media_player` entity opens a full player:

- Album art (or the player's icon) and the title, artist and album. TV episodes show their series and season/episode.
- A progress bar with elapsed and total time. Drag it to seek, if the player supports seeking.
- Shuffle, previous, back, play/pause, forward, next and repeat buttons. Each appears only if the player supports it. Back and forward jump by the [media player widget](widgets/media-player.md)'s `seek_step` (15 seconds by default).
- A volume slider and mute button, or volume −/+ buttons for players that only step the volume.
- **Source** and **Sound mode** pickers, if the player lists any.
- Stop and Turn off buttons, and the current state and app.

While the player is off, the dialog shows only a **Turn on** button. In landscape the dialog is wider, with the art beside the controls.

## Disabling the Dialog

```yaml
type: sensor
entity: sensor.power_usage
more_info:
  disabled: true
```

Or use `hold_action: none` to disable only the hold gesture while keeping the dialog accessible via `tap_action: more_info`.

## Showing a Different Entity

Use `entity_id` to open the dialog for a different entity than the widget's own:

```yaml
type: sensor
entity: sensor.outdoor_temperature
title: Outside
more_info:
  entity_id: weather.home # open weather dialog instead
```

## Customizing the Header

`title`, `subtitle`, and `header_background` all support static strings, state maps, and `{{ }}` expressions:

```yaml
type: sensor
entity: sensor.battery
more_info:
  title: 'Battery — {{ state }}%'
  header_background: "{{ Number(state) < 20 ? '#e53935' : '#1e1e2e' }}"
```

## History Chart Options

For sensor entities with a unit of measurement, the dialog shows a history chart. Configure it with:

```yaml
type: sensor
entity: sensor.power_usage
more_info:
  chart_hours: 72 # show 3 days of history
  chart_min: 0 # pin Y-axis at 0
  chart_max: 5000 # cap at 5000W
```

Suppress the chart entirely:

```yaml
more_info:
  chart: false
```

## Examples

**Sensor with custom chart range:**

```yaml
type: sensor
entity: sensor.indoor_humidity
title: Humidity
more_info:
  chart_hours: 48
  chart_min: 0
  chart_max: 100
```

**Widget that opens a weather dialog:**

```yaml
type: sensor
entity: sensor.outdoor_temperature
title: Outside
subtitle: 'Tap for forecast'
tap_action:
  action: more_info
more_info:
  entity_id: weather.home
  title: Weather
```

**Light with custom header color:**

```yaml
type: light
entity: light.living_room
more_info:
  header_background: "{{ state === 'on' ? 'rgb(255, 200, 80)' : '#1e1e2e' }}"
```

**Disable more-info completely:**

```yaml
type: switch
entity: switch.christmas_lights
more_info:
  disabled: true
```
