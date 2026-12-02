# Sensor Widget

Displays a sensor entity's state and unit of measurement. Optionally renders a smooth area chart in the widget background showing recent history.

**Default size:** 2×2

```yaml
type: sensor
entity: sensor.living_room_temperature
title: Temperature
```

## Properties

| Key        | Type             | Default | Description                                                                                                                                         |
| ---------- | ---------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entity`   | string           | —       | Sensor entity ID                                                                                                                                    |
| `chart`    | object / `false` | —       | Enable background chart. Omit to hide, set to `{}` or a config object to show                                                                       |
| `decimals` | number           | —       | Round a numeric state to this many decimal places. Non-numeric states are shown as they are. By default the value is shown as the entity reports it |

On a one-row tile (`height: 1`), the title sits on the left and the value on the right, and the chart is hidden.

## Background Chart

Add a `chart` key to render a smooth history area chart along the bottom 40% of the widget background, below the value. The chart is purely decorative — no axes, labels, or tooltips are shown. It's drawn as a faint fill (20% opacity) under a 40%-opacity line, so the labels stay readable over it.

```yaml
type: sensor
entity: sensor.power_usage
chart: {} # show chart with all defaults
```

### Chart options

| Key         | Type                      | Default | Description                                                                                                                    |
| ----------- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `hours`     | number                    | `24`    | How many hours of history to display                                                                                           |
| `min`       | number                    | auto    | Y-axis minimum (auto-padded if omitted)                                                                                        |
| `max`       | number                    | auto    | Y-axis maximum (auto-padded if omitted)                                                                                        |
| `smoothing` | number                    | `0.3`   | Curve smoothness (0–1). Higher values reduce data points and produce a more gradual line                                       |
| `color`     | string / map / expression | white   | Chart line and fill color, drawn at reduced opacity. Supports hex, `rgb()`, CSS variables, state maps, and `{{ }}` expressions |

```yaml
type: sensor
entity: sensor.power_usage
chart:
  hours: 12
  smoothing: 0.6
  color: 'var(--yellow-5)'
```

```yaml
# Color based on entity state
type: sensor
entity: sensor.battery_level
chart:
  color:
    low: '#e53935'
    medium: '#fb8c00'
    high: '#43a047'
    default: '#43a047'
```

### Where the history comes from

The chart's data depends on the sensor's `state_class`:

- **`measurement`:** 5-minute means from HA's long-term statistics.
- **`total` and `total_increasing`:** the 5-minute values from HA's long-term statistics.
- **No `state_class`:** every state change in the window. A sensor that updates every few seconds can have tens of thousands of these over 24 hours, which is slow to load on a tablet. Past 20,000 the dashboard lists a warning under Issues.
  - To fix it, give the sensor a `state_class` in HA (for example with `customize`), or lower `hours`.

## More-info Dialog

Long-pressing the widget opens a detail dialog with a full interactive history chart (if the entity has a numeric `unit_of_measurement`). See [More-info Configuration](../more-info.md) for customization options.

## Examples

**Simple temperature sensor:**

```yaml
type: sensor
entity: sensor.bedroom_temperature
title: Bedroom
subtitle: Temperature
```

**Power usage with background chart:**

```yaml
type: sensor
entity: sensor.power_usage
title: Power
chart:
  hours: 6
  smoothing: 0.7
  color: 'var(--q-warning)'
```

**Battery level with color-coded chart:**

```yaml
type: sensor
entity: sensor.phone_battery
title: Phone Battery
chart:
  color: "{{ Number(state) < 20 ? '#e53935' : '#43a047' }}"
```
