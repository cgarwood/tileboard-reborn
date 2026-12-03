# TileBoard Reborn: Config Reference for AI Agents

<!--
Condensed, machine-oriented copy of docs/configuration/. Keep it in sync:
whenever a page under docs/configuration/ changes, update the matching section here.
No prose, no screenshots. One line per option. Notation:
  key: type = default. description
  "dyn" = dynamic prop: static string | state map {state: value, default: value} | "{{ js expr }}"
  *required*
-->

Home Assistant dashboard for wall tablets. Config is YAML, parsed by HA's loader (`!include`, `!include_dir_merge_list`, `!secret`, etc. work). One folder per display: `configs/<name>/config.yaml`, served at `/config/<name>`. `GET /api/configs` lists them as `[{name, title}]` (title = the config's `name`) for the onboarding dropdown. `?config=<name>` in the page URL (before or after the `#`) loads that config and remembers it. Full user docs: `docs/configuration/`.

## Shared concepts

**Dynamic props ("dyn")**: three forms.
- Static: `background: "rgb(30,50,80)"`
- State map: `background: { on: "#4caf50", off: "#333", default: "#333" }`. Lookup is `map[state] ?? map.default`.
- Template: `"{{ state === 'on' ? 'a' : 'b' }}"`. It is JavaScript, not Jinja. Scope: `state`, `attributes`, `entity(id)` (returns the entity object), `states` (all entities keyed by id). Re-evaluates when a read entity changes. If it mentions `Date`, it also re-evaluates every minute.
- In YAML, single-quote templates that contain regex backslashes.

**Visibility** (widgets, sections, pages, custom slides):
```yaml
visibility:
  match: all            # all (AND, default) | any (OR)
  conditions:
    - entity: sensor.x  # required for every type except template
      state: "on"       # or: not: "off" | above: 60 | below: 95 (numeric)
    - template: "{{ Number(states['sensor.n'].state) > 0 }}"
```
Hidden widgets and sections are removed from the DOM, and later widgets move up (use `conditional` to keep the space). A hidden page is only removed from the nav rail and can still be reached by URL or a `navigate` action.

**Icons**: MDI names with the `mdi-` prefix (`mdi-home`).

## Top level (`config.yaml`)

```yaml
name: My Dashboard            # *required*
ha_url: http://ha.local:8123  # *required*
grid_size: 64                 # px per grid cell (optional)
layout: {...}                 # orientation / nav position (optional)
pages: [...]                  # *required*
screensaver: {...}
restrictions: {...}
resources: [...]
weather_alerts: {entity}
sendspin: {server, name}
events: [{command, action}]
notifications: {duration, expire, restriction} | false
```

## Pages

Page keys: `id` (used in URL), `name` (toolbar), `icon` (nav rail), `visibility`, `sections` (list; the string `"break"` starts a new row), `grid_size` (overrides global), `background` (`{color, image, style}`), `toolbar_background` (string/expr), `nav_background` (string/expr; nav rail or bottom bar; the bottom bar falls back to `toolbar_background`).

Layout (top-level `layout`):
- `orientation: auto|landscape|portrait = auto`. `auto` follows the device and updates on rotation. Portrait: sections in a row wrap and the page scrolls vertically; screensaver slides use portrait layouts. A forced value also applies to the screensaver.
- `nav_position: auto|left|bottom = auto`. `auto` = `left` rail in landscape, `bottom` bar in portrait. Bottom bar background: page `nav_background` → `toolbar_background` → `--nav-bar-background` CSS var (default `var(--toolbar-background)`).
- `header.battery: bool = true`. Fully Kiosk battery level and charging status in the top bar. Set false on battery-less devices that report a fake level.
- `header.issues: bool = true`. Red/amber badge with a count in the top bar when there are issues; opens the Issues dialog (also in the ⋮ menu). See Issues.
- `header.notifications: bool = true`. Bell with unread count, shown once a notification has arrived; opens the history. See Notifications.
- `header.volume: bool | list = true`. Fully Kiosk device volume sliders (with mute toggle) in the header ⋮ menu. `true` = `[media]`; a list picks streams/order from `media|notification|alarm|system|ring`; `false` hides. Sendspin/web audio use `media`.

Section keys: `name` (header label), `width` (grid columns, default 4), `widgets` (list), `visibility`, `style` (inline CSS object), `name_style` (inline CSS object for the header).

## Widgets: common keys

| Key | Type | Notes |
|---|---|---|
| `type` | string | *required* |
| `entity` | string | HA entity id |
| `title` | dyn | defaults to friendly name |
| `subtitle` | dyn | |
| `background` | dyn | color or any CSS background |
| `icon` | dyn | |
| `icon_color` | dyn | |
| `state_badge` | dyn | overrides badge text |
| `class` | dyn | extra CSS class |
| `style` | object | inline CSS |
| `grid` | `{width, height}` | grid units; overrides the type's default size |
| `restriction` | string | id from `restrictions` |
| `visibility` | object | see above |
| `tap_action` / `hold_action` | action or list | see Actions |
| `more_info` | object | see More-info |

### Widget types

Size is the default `width×height`. Tap/hold defaults are listed under Actions.

Small tiles (switch, light, fan, lock, button, sensor_icon, sensor, number): 1×1 shows a smaller icon/value and the title only. One cell high and 2+ wide is a single row: icon left, subtitle and title beside it, state badge inline on the right.

- **`sensor`** (2×2): state plus unit. `decimals` rounds a numeric state (default: as reported). `chart`: absent = no chart, `false` = disabled, `{}`/`null` = defaults, or `{hours=24, min, max, smoothing=0.3 (0–1), color (dyn, default white)}`. The chart is a decorative background sparkline in the bottom 40%, drawn faintly (fill 20%, line 40% opacity of `color`). Data: `state_class` `measurement` → 5-min statistic means, `total`/`total_increasing` → 5-min statistic values, none → raw state changes (Issues warning past 20,000 rows; suggest a `state_class` or fewer `hours`). One-row tile: title left, value right, no chart.
- **`sensor_icon`**: icon plus a state badge (top right, with unit). Binary sensor states are worded by device class like HA (door/window/opening/garage_door Open/Closed, motion/occupancy/smoke/… Detected/Clear, presence Home/Away, connectivity Connected/Disconnected, problem Problem/OK, moisture Wet/Dry, lock Unlocked/Locked, …); other on/off/unavailable/unknown are capitalised. `state_badge` overrides it; templates see the raw state. The same wording is used by the sensor value, list rows and more-info. `icon_color` defaults to white. Auto-icon order: entity `icon` attribute, then device class (state-aware for binary_sensor/cover), then domain fallback.
- **`button`** (2×2): no extra keys. Default tap is `button.press` on `entity`. Often used without an entity, with a custom `tap_action`.
- **`switch`** (2×2): no extra keys. Tap calls `homeassistant.toggle`.
- **`light`** (2×2): `step` = 10. Brightness % change for the on-widget +/− controls. Badge shows brightness. One-row tile: +/− in a row when width ≥ 3, hidden at 2×1.
- **`climate`** (4×2): `features: {mode=true, setpoint=true, fan_mode=false}`. Layout depends on size: compact (small), wide (width ≥ 4), vertical (height ≥ 4). With a low/high range (usually `heat_cool`), shows heat-to (low) and cool-to (high) setpoints, each with its own +/−. Setpoints snap to `target_temp_step` (default 0.5 °C / 1 °F) within `min_temp`/`max_temp`.
- **`camera`** (2×2): `stream_mode` = `snapshot` | `stream` (HLS). `snapshot_interval` = 5 (seconds). Tap opens fullscreen.
- **`weather`** (2×4): no extra keys. Layouts are compact, wide (w ≥ 4, horizontal forecast) or vertical (h ≥ 4, forecast list).
- **`calendar`** (4×4): `calendars`: list of `{entity*, color, name}`. `color` defaults to the entity's color attribute, then a rotating palette. Tapping an event opens an event dialog.
- **`fan`** (2×2): no extra keys. Tap toggles. +/− change speed %. One-row tile: +/− in a row when width ≥ 3, hidden at 2×1.
- **`number`** (2×2): works with `number` / `input_number`. Step, min and max come from entity attributes. The value is shown to the step's precision (step 1 → "71", 0.25 → "71.25"), here and in more-info. +/− step the value. Tap opens a value prompt. One-row tile: value over title on the left, +/− in a row on the right, no badge.
- **`lock`** (2×2): no extra keys. Tap calls `lock.lock`/`lock.unlock`. States: locked, unlocked, locking, unlocking, jammed. Usually paired with `restriction`.
- **`list`** (4×4): `items`: list of rows. Row keys: `entity`, `name` (dyn), `caption` (dyn), `icon` (dyn), `state` (dyn, right-hand text), `restriction`, `refresh_interval` (ms; only needed for faster-than-minute templates), `features`: list of
  - `brightness_slider`
  - `color_presets: { presets: [{name, color_temp (K) | rgb: [r,g,b]}] }`
- **`menu`** (4×4): a day's menu, such as a school lunch. Keys: `entity`*, `source` = `nutrislice` | `sections`, `tomorrow_entity` (nutrislice default: `entity` with `_today` replaced by `_tomorrow`), `switch_at` = `"00:00"` (HH:MM; time from which tomorrow is shown), `fallback_to_tomorrow` = true, `hide_sections` (case-insensitive; nutrislice default `[Extra Extra, Milk & Condiments]`), `attribute` = `categories` (sections source only). A `date` attribute (YYYY-MM-DD) on the entity is used to match it to a day. The `sections` source expects an attribute shaped as `{SectionName: [items]}`. Tap opens a full-day dialog (replaced if `tap_action` is set). CSS var: `--menu-widget-background`.
- **`conditional`** (2×2): a fixed slot that shows different widgets by condition. It has no card or actions of its own. Keys: `cases`: list of `{conditions, match, widgets, grid}` (`conditions`/`match` as in visibility; no conditions = always matches; first match wins), `default`: list of widgets shown when no case matches. With no match and no `default`, the slot stays empty but keeps its size. Children are laid out on an inner grid that lines up with the section's cells, each sized by its own `grid`; overflow is clipped. The slot uses the active case's `grid`, falling back to the conditional's `grid`, so only cases with their own `grid` reflow the section. Children's `visibility` reflows only inside the slot. `visibility` on the conditional removes the whole slot. Can be nested.
- **`html`** (2×2): custom markup in a widget card. Keys: `html`* (string, template or state map; a state-map entry may contain templates; `{{ }}` results are HTML-escaped, the rest is used as written; fills the card with no padding), `css` (scoped to this widget: every selector is prefixed with a widget class, `:scope` = the card itself; `@media`/`@supports` work; `@keyframes` names stay global), `entity` (optional; sets `state`/`attributes`). `title`/`subtitle` are drawn bottom-left like built-in widgets only when set (no entity-name fallback for `title`); `icon` is not drawn. `<script>` doesn't run. No default tap; `tap_action`/`hold_action` work as usual. Icons: `<i class="mdi mdi-NAME"></i>`. Defaults: `--html-widget-background`, white text, headings/paragraphs with no margin (`h1` 1.6em, `h2` 1.35em, `h3` 1.15em, others 1em). The standard layout classes work in the markup for a native tile look: `state-area` (centered), `state`, `state-badge` (top-right), and `label-group` (bottom-left) holding `subtitle`/`title` for hand-made labels. Don't use `cqw`/`cqh` (needs a newer WebView than Chrome 100).
- **`alert`** (4×1): colored banner: icon, message, optional label on the right. Keys: `level` (dyn; `info` default | `success` (`good`, `ok`) | `warning` (`warn`) | `error` (`bad`, `critical`, `danger`)), `message` (dyn; default entity state; wraps to 2 lines, 4 when height ≥ 2), `title` (dyn; small uppercase label on the right; no entity-name fallback), `icon` (dyn; default per level), `pulse` (bool; brightness pulse while `error`). Color = `--level-{level}` (shared with notifications); `background` overrides. Card gets `level--{level}` class. Height ≥ 2 = larger icon/text. No default tap.
- **`gauge`** (2×2): SVG ring/arc with value + unit centred; standard title/subtitle (title defaults to entity name). Keys: `min` = 0, `max` = 100 (out-of-range clamps), `shape` = `ring` (full circle from top) | `arc` (270°, open at bottom), `segments`: list of `{from, color}` (highest `from` reached wins; any order), `color` (dyn; overrides segments), `decimals` (round; default shows the raw state), `unit` (dyn; default entity unit), `value` (dyn; instead of entity state). Colors: level names (as alert, incl. aliases; drawn with the lighter `--level-*-bright` shades) or CSS colors; default `info`. Non-numeric value = empty gauge + "—". CSS var: `--gauge-widget-background`.
- **`hero`** (8×3): large welcome banner. Keys: `title` (dyn; default time-of-day greeting), `subtitle` (dyn; default "Weekday, Month D · h:mm"; both refresh each minute), `message` (dyn; extra line under the subtitle), `weather` (weather entity on the side: icon, temp, condition · humidity; also drives the overcast background), `side` (instead of weather: `{entity, value, unit, icon, label}` stat, or `{widget: {...any widget}, width: 2}` column in cells), `chips`: list of `{text (dyn; default entity state + unit), icon, entity (sets state/attributes in chip templates), color (level name or CSS), visibility, tap_action (no default), hold_action (default: more-info for the chip's entity)}`; chip `more_info` opens the chip's entity unless the action names one; chip gestures don't trigger the hero's own; the hero's `restriction` applies to chips. `sun_entity` = `sun.sun`. Background (unless `background` is set): class `hero--day` (sun > 6°), `hero--dawn`/`hero--dusk` (within 6°, by `rising`), `hero--night` (< -6°), plus `hero--overcast` when `weather` is cloudy/rainy/snowy/fog/stormy; themes restyle `.widget-hero.hero--night` etc. Height 2 = smaller text, ≥ 4 = bigger.
- **`media_player`** (4×2): `controls` = `[power, previous, play_pause, next]` (ordered list of `power`, `previous`, `rewind`, `play_pause`, `stop`, `fast_forward`, `next`, `volume_down`, `volume_up`, `mute`, `shuffle`, `repeat`; unsupported by the entity = hidden; only `power` while off; unknown names reported in Issues; when the tile is too narrow (~2 buttons per cell of width) `play_pause`, `next`, `previous`, `power` are kept first), `seek_step` = 15 (s, for `rewind`/`fast_forward`; needs seek support + known length), `artwork` = true, `progress` = true (bottom-edge bar, only with a known length). `title` = player name top-left (default friendly name); main line = `media_title` (else app name, else state like "Off"/"Idle"); second line = `subtitle` or artist (or series). Art (while playing/paused) fills the tile with a scrim; tiles ≥ 2× as wide as high put it square on the right over a blurred copy. Badge: app/source name while playing. One row: thumbnail, text, controls (none at 2×1). 1×1: art/icon, first control, title. `restriction` applies to every button. CSS vars: `--media-player-widget-background`, `-on` (while playing), `--media-player-progress-color`.

## Actions

`tap_action` / `hold_action` take one action or a list (run in order), on every widget type. Setting `tap_action` replaces the widget's default tap. `action: none` disables the gesture. Actions with no other keys can be written as a bare string: `tap_action: more_info` (also `none`, `screensaver`).

| `action` | Keys |
|---|---|
| `service` | `service` (`domain.service`), `data` |
| `navigate` | `page` (page id) or `url` (external) |
| `more_info` | `entity` (optional; defaults to widget entity; another entity gets its own name and default dialog settings) |
| `none` | — |
| `screensaver` | — (activates it) |
| `event` | `event` (type), `data` (fires an HA event) |
| `javascript` | `data` (JS string, not a template). The only variable in scope is `data`: the event data when run from `events`, `{}` otherwise. Example (Fully Kiosk API): `fully.setScreenBrightness(10)` |

Action `data` fields are never templated.

Defaults:

| Widget | Tap | Hold |
|---|---|---|
| switch, fan, lock | toggle | more-info |
| light | toggle | more-info |
| button | `button.press` | more-info |
| number | value prompt | more-info |
| camera | fullscreen | none |
| sensor, sensor_icon, weather | none | more-info |
| menu | full-day dialog | more-info |
| media_player | more-info | more-info |

## More-info dialog

The view depends on the entity's domain: `light` (toggle, brightness, color temp), `climate` (modes, setpoint or heat-to/cool-to range, fan mode), `number`/`input_number` (slider, +/−), `weather` (conditions plus Daily/Hourly/Twice Daily tabs), `media_player` (art, title/artist/album or series SxEy, seek slider if seekable, shuffle/prev/back/play-pause/forward/next/repeat each only if supported (back/forward use the opening widget's `seek_step`, default 15), volume slider + mute or −/+ for step-only players, Source and Sound mode selects, Stop/Turn off; only a Turn on button while off; landscape = wider dialog (820px), art beside controls). Every other domain gets the state plus a history chart if the entity has a unit of measurement.

`more_info` keys: `disabled` = false, `type` (view: built-in `light|climate|number|weather|media_player|sensor` (needs an entity, else `sensor`) or a custom view from `registerMoreInfo`; unknown → domain view + Issues warning; a custom type lets a widget without an entity open the dialog), `entity_id` (show another entity), `title` (dyn), `subtitle` (dyn), `header_background` (dyn), `chart` (`false` hides the chart), `chart_hours` = 24, `chart_min`, `chart_max`.

## Screensaver

```yaml
screensaver:
  timeout: 300            # *required*, seconds idle before it starts
  media_source: 'media-source://media_source/local/...'  # *required*, image folder
  slide_duration: 5       # seconds per image; info slides default to 2x this
  weather_entity: weather.home
  calendars: [{entity*, name, color}]  # "Today's" / "Tomorrow's Events" slides, shown only when there are events; events go in one column, then two (if each column gets 300px+), then the slide asks for `clock: compact`, all decided by measuring what fits above the full clock
  menus: [...]            # one slide each; same keys as the menu widget, plus `title`, `background` and `overlays`
  custom_slides: [...]
  now_playing: [{entity*, takeover, paused, controls, up_next, duration, overlays}]
  backgrounds: {weather, calendar, menu, custom}
  overlays: [{type*, region, mode, visibility, id, entity}]  # replaces the default clock/weather/alerts list
  slide_overlays: {image|weather|calendar|menu|custom|now_playing: {clock: compact, ...}}
```

**Overlays** drawn over the slides: `clock` (default region `bottom-center`; modes `full`/`compact`/`hidden`, compact = one line, time only), `weather` (`top-right`; `weather_entity` or the overlay's `entity`; tap jumps to the weather slides; `full`/`hidden`), `alerts` (`top-left` weather alert badges; `full`/`hidden`), `next_event` (`top-left`, not in the defaults; `full`/`compact`/`hidden`; options `entity` or `entities` (default the screensaver `calendars`, whose name/colour it borrows), `days` (events starting within N days, 1 = today; default any, store fetches 30), `count` (default 1), `ongoing` (default false: include started-not-ended events, "Now · until …"; today's all-day events count as started), `all_day` (default true); renders nothing when empty; compact = one line per event, no calendar name), `now_playing` (`bottom-left`, not in the defaults; `full`/`compact`/`hidden`; art + title + artist/album of `entity` (a media_player), or this tablet's Sendspin player when no entity (reported in Issues if `sendspin` isn't configured either; announcements show their text); shown only while playing unless `paused: true`; `artwork: false` hides the art; max 400px wide; compact = one line, small art), `chips` (`top-right`, not in the defaults; `full`/`compact`/`hidden`; `entities: [entity_id | {entity*, name, icon, state, color, decimals, visibility}]`; name/icon/state/color take text, a state map or a template; defaults: entity's icon, formatted state + unit, white icon; missing entities skipped and reported in Issues; wraps towards the region's edge (`--region-justify`); compact = smaller, no names), `custom` (`top-center`, not in the defaults; `full`/`compact`/`hidden`; custom slide keys `entity`, `header`, `icon`, `title`, `text`, `footer`, `html`, `css`, `class` with the same templates/escaping and the same hide rules (entity unavailable, or `text`/`title` empty); card = icon beside the text, white with shadow; `css` is scoped to the overlay (`:scope` = its root), unlike slide css; compact drops header/footer, smaller type, and adds `screensaver-custom--compact`). `compact` on an overlay without it means `full`. `screensaver.overlays` replaces the default list `[clock, weather, alerts]` (`[]` = none); entry keys: `type`*, `region` (`top-left|top-center|top-right|middle-left|middle-right|bottom-left|bottom-center|bottom-right`), `mode` (base mode, default `full`; `hidden` can still be shown by a slide request), `visibility` (hides it while failing, overriding requests), `id` (request key to target one of several of a type), `entity`. Regions stack in list order (side by side in top/bottom-center, vertically elsewhere). Slides keep clear of top/bottom-center only, not corners or middles. Corner/middle regions are capped at half the width (`calc(50% - 32px)`), so same-edge corners can't overlap; nothing keeps corners clear of the centre regions. Mode resolution: a configured request (`slide_overlays[kind]`, overridden by the menu/custom slide's own `overlays: {id-or-type: mode}`; `id` key beats type key) wins outright; otherwise the overlay's `mode`, shrunk (never shown) by built-in defaults (menu → `clock: compact`; calendar → `clock: compact` only when its events don't fit in two columns above the full clock; current conditions → `weather: hidden`; now_playing slide → `clock: compact`, `now_playing: hidden`). Unknown types/regions/modes are reported in Issues. Mode changes fade over 1 s with the slide, and slide content re-fits to the freed space.

**now_playing** entries (a single object is accepted too; entries without `entity` are reported): full-screen slide for one `media_player` while it's `playing`/`buffering` (or `paused` with `paused: true`, default false); appears on start, removed 5 s after it stops (track-change blips don't drop it). Blurred art backdrop, big art, title/artist/album (+ app name), progress bar (known length only), `controls` = true (previous / play-pause / next, unsupported hidden; taps don't dismiss; only the visible slide's buttons respond), `up_next` = true (Music Assistant only, via `music_assistant.get_queue`: next item's art/title/artists/duration plus remaining count; HA gives only the next item, not the full queue; refetched on track/shuffle/repeat change; non-MA players are skipped after one refused call), `duration` (default 2× `slide_duration`), `overlays`. `takeover` = false: when true and playing, the rotation is only the playing takeover slides, resuming normally after. Without takeover it's first among the info slides. Landscape: art left, info right; portrait: stacked. Built-in request: `clock: compact`, `now_playing: hidden`.

**custom_slides** entry keys: `type` (slide registered by a module via `registerSlide`; it draws everything, so header/icon/title/text/footer/html/css don't apply, but entity/visibility/background/duration/overlays/class do; left out while unregistered, Issues warning if never registered), `entity` (slide is hidden while it is unavailable/unknown), `header`, `icon`, `title`, `text`, `footer` (each takes text, a state map or a template), `html` (replaces the card layout; template output is HTML-escaped), `css` (global while the slide shows, so scope it with `class`), `class`, `background`, `visibility`, `duration` (seconds; default 2× `slide_duration`), `overlays`. The slide is hidden when `text` (or `title` if there is no text) resolves to empty. Content is centred with room for the clock at the bottom. Override the background with `.your-class.custom-slide { background: ... }`. Slide `css` can keep clear of the overlays with the measured CSS variables `--screensaver-inset-top`/`-bottom` (centre of that edge; the clock is bottom), `--screensaver-corner-top`/`-bottom` (taller corner on that edge; weather/alerts are top corners) and `--screensaver-inset-left`/`-right` (middle of that side; built-in slides ignore these): edge-to-far-side distance plus a gap, `0px` when empty or hidden by the slide's overlay modes.

**Backgrounds** values: an image URL (`/media/...` from the server's `media` folder, or `https://`), a state map (`weather` matches the weather condition; `menu` and `custom` match the slide's entity; `calendar` only uses `default`), a template, or `false` (gradient only). Weather, calendar and menu slides have built-in photos. Custom slides have none. If an image fails or nothing matches, the built-in photo is used.

## Restrictions

```yaml
restrictions:
  <id>:                       # referenced by widget/list-row `restriction`
    name: Child Lock
    conditions: [{entity, state}]   # optional; if omitted, the restriction always applies
    pin: { code: 1234, message: "..." }   # numeric code
    # or
    confirm: { message: "..." }
    unlock_time: 5            # seconds unlocked after success; default relocks immediately
```

## Resources

```yaml
resources:
  - url: /local/theme.css          # /local/ = server's www folder (data/www/ in Docker)
  - url: https://fonts.googleapis.com/css2?family=X
    type: css                      # required when the URL doesn't end in .css
  - url: /local/widgets/greeting.js # type: module, inferred from .js/.mjs
```
Stylesheets load in order after the app styles, so they override them. A reload applies changes to the list. Failed loads only log a warning. Modules can't be unloaded: removing or editing one needs a page reload.

**Custom widgets** (module resources): modules load in order, one after another, via `import()`. They register Vue 3 components through `window.tileboard`:
```js
const { vue, components, useWidget, registerWidget } = window.tileboard;
const { h } = vue;
registerWidget('greeting', {
  props: { widget: { type: Object, required: true } },
  setup(props) {
    const { title } = useWidget(() => props.widget);
    return () => h(components.BaseWidget, { widget: props.widget }, () =>
      h(components.QCardSection, { class: 'widget-body' }, () => h('div', { class: 'title' }, title.value)));
  },
}, { width: 3, height: 2 });   // optional default grid size
```
Render functions only (no template compiler). Type names: `[a-z][a-z0-9_-]*`, built-in types can't be replaced; returns false + Issues warning if rejected. `window.tileboard`: `registerWidget`, `vue`, `components` (`BaseWidget`, `QBtn`, `QCardSection`, `QIcon`, `QSlider`, `QSpinner`, `QToggle`), `useWidget`, `resolveWidgetProp`, `useHomeAssistantStore`, `useActionExecutor`, `useMoreInfoStore`, `useRestriction`, `formatEntityState`, `useMinuteClock`, `registerMoreInfo`, `registerSlide`, `apiVersion` (1). `useRestriction(() => widget)` → `{ isLocked, withUnlock(fn) }` from the widget's `restriction` (or any `{ restriction: id }`); BaseWidget already gates tap/hold, use it for the widget's own controls. Wrapping in `BaseWidget` gives tap/hold actions, more-info, restrictions, the missing-entity placeholder and `.widget-{type}` classes; style the card with `.widget-{type}`. Unregistered types show a blank placeholder while modules load (up to 10 s), then the invalid-type error. Module load failures and custom widget setup errors are listed in Issues; the widget shows "Custom widget error". Cross-origin modules need CORS (`/local/` has it).

**Custom more-info views**: `registerMoreInfo(name, component, { domains?: string[], wide?: boolean })`. Shown for `more_info.type: name` and for entities in `domains` (built-in domains can be taken over; `more_info.type` wins). Props: `entityId` (null if the widget has none), `widget` (undefined when a more_info action names another entity), `config` (the `more_info` block). The dialog keeps its header; the view fills the body. `wide` = 820px in landscape. Built-in view names are reserved. Spinner while modules load; setup errors → error message + Issues.

**Custom screensaver slides**: `registerSlide(name, component)`, used by `custom_slides` entries with `type: name`. Props: `config` (the entry), `active` (true while on screen; neighbours are pre-mounted). Drawn full-screen over the custom-slide gradient; `--slide-bg` holds the background URL; use the `--screensaver-inset-*` variables to keep clear of overlays. Emit `update:requested-overlays` (`{ clock: 'compact' }`) for content-based requests (shrink only; the entry's `overlays` wins). Taps dismiss the screensaver unless the handler calls `stopPropagation()`. Setup errors leave the slide blank + Issues.

**Theming CSS variables**: `--page-background`, `--toolbar-background`, `--nav-bar-background`, `--header-menu-background`, `--text-light`/`-dark`/`-lighter`, `--widget-title-color`, `--widget-subtitle-color`, `--widget-border-radius`, `--section-padding`, `--section-gap`, `--{type}-widget-background`, `--{type}-widget-background-on` (sensor, switch, light, fan, media-player), `--climate-heating-background`, `--climate-cooling-background`, `--climate-{hvac_action}-color` (more-info action chip; fallback `--climate-action-color`), `--level-info`/`-success`/`-warning`/`-error` (alert, notifications); `--level-*-bright` (lighter shades, gauge rings), `--lock-widget-background-locked`, `--lock-widget-background-jammed`.

**Selectors**: `.widget-{type}` and the state classes `state--on`, `state--off` and `state--{slugified-state}`.

## Weather alerts

```yaml
weather_alerts:
  entity: sensor.weatheralerts_1   # *required*; sensor from the weatheralerts HACS integration (NWS, US only)
```
Reads the sensor's `alerts` attribute. While alerts are active, a footer bar on every page cycles through them every 7 seconds (icon, event name, expiry), and the screensaver shows one badge per alert. Tapping either opens a dialog with the headline, description and instructions. Each alert gets a CSS class from its event name, lowercased with dashes (`flood-watch`). Built-in colors cover thunderstorm, tornado, flood and winter storm types; anything else uses the default blue. Override or add colors with a stylesheet, e.g. `.heat-advisory { background-color: ... }`.

## Sendspin

```yaml
sendspin:
  server: http://music-assistant.local:8095   # *required*, Sendspin server base URL (e.g. Music Assistant)
  name: Kitchen Tablet                        # *required*, player name shown in the server
```
The tablet registers as a Sendspin speaker. Its player ID is generated, not configured: `fk-<Fully Kiosk device id>` in Fully Kiosk, otherwise a random UUID kept in `localStorage`. A now-playing bar (prev/play-pause/next, can be minimized) appears while media is present. Tapping the title opens a player with shuffle, repeat and volume. The player reconnects automatically.

Announcements: playback with no track title (e.g. `music_assistant.play_announcement`) hides the bar and pill until it ends. Its text is shown by a `notify` event with `announce` (see Notifications); announcements without one show nothing.

## Events

```yaml
events:
  - command: show_cameras      # *required*, matched against the event's data.command
    action:                    # *required*, one action or a list
      action: navigate
      page: cameras
```
Listens for HA events of type `tileboard`. Fire one with `event: tileboard`, `event_data: {command: show_cameras, ...}`. Unmatched commands are ignored (`notify` is built in, see Notifications). Every open dashboard with a matching `command` reacts; there is no per-device targeting, so use a command name unique to one display's config. Extra event-data fields reach `javascript` actions as `data` (`data.brightness`). Other action types use their config as written. `more_info` needs an `entity` here (no widget to default to). Events fired while disconnected are missed. HA only sends custom events to admin users.

## Issues

Problems are shown on the dashboard, not just the console. Issues dialog (header badge or ⋮ menu) lists: template compile/runtime errors (with the expression), rejected service calls/events and taps while disconnected, `javascript` action errors, unknown action types, failed Reload Config, unparseable widget `css`, unknown screensaver overlay types/regions/modes, a `now_playing` overlay with no entity or `sendspin`, unknown `chips` entities, bad `resources` entries/stylesheets, failed modules and custom widget errors, screensaver image load failures, tileboard event subscription failures, and HA/Sendspin disconnected for more than 10 s (removed when reconnected). Each issue is listed once; template/config issues clear on config reload; max 50. Only failures of something the user just did (tap, Reload Config) also show a toast at the top. The server reports config load errors (YAML file/line/column, missing secret) as `{ "error": "..." }`; at startup a failed config load shows an error page that retries after 5/10/20/30 s then every 60 s, with a button to the config picker. A failed Reload Config keeps the current config.

## Notifications

Built-in `tileboard` event command `notify` (no `events` entry needed). Event data: `message`, `title` (one required), `level` = `info` | `warning` | `critical`, `icon` (mdi-*; default per level), `duration` (s, banner only), `expire` (s or `HH:MM:SS`; removed from history and screen after that, checked once a minute; default `notifications.expire`, else never), `target` (name or list; matches the server config name from `?config=<name>`, the config's top-level `id`, or the TileBoard ID from Device Info; omitted = every dashboard), `announce` (`true` | `only`, see Spoken).
```yaml
- event: tileboard
  event_data: {command: notify, title: Laundry, message: Washer is done, target: kitchen}
```
info/warning: banner at the top, timed (default 10 s, `notifications.duration`), tap to dismiss, queued one at a time. critical: full-screen red card until Dismiss. Both show over the screensaver without stopping it. History: last 50, stored on the tablet (survives reloads), bell in the header with unread count (appears once one arrives; `header.notifications: false` hides it), also in the ⋮ menu. Read = banner tapped, critical dismissed, or history list closed. `notifications: false` ignores them. Needs an HA admin user (custom events).

**Spoken** (Sendspin): send `notify` with `announce` just before `music_assistant.play_announcement` (MA passes no text to the player). `announce: true` = shown at once, paired with the next announcement that plays on this tablet; `only` = shown only when an announcement starts here within 60 s (send untargeted; dashboards without `sendspin` ignore it). Pairing is FIFO per tablet. While its announcement plays: pulsing speaker icon on the banner/critical card, banner countdown waits until it ends (then full `duration`), and it moves to the front of its queue. History marks it with a bullhorn. Announcements without a notification show nothing. Android Companion TTS (`message: TTS` + `data.tts_text`) = `tts_text` shown, as with `announce: true`.

**Actionable** (Companion app syntax): event-data `data:` = the same block sent to `notify.mobile_app_*`. `data.actions[]`: `action` (ID; `URI` = link button, no event), `title`, `uri` (`entityId:<entity>` → more-info, `/<page id>` → page, `http(s)://` → open; `/lovelace/…` unsupported → Issue), `behavior: textInput` (+ `textInputButtonTitle`, `textInputPlaceholder`; text → `reply_text`), `destructive` (red), `authenticationRequired` (PIN/confirm of the restriction named by `notifications.restriction`, else a plain confirm). Other `data`: `tag` (same tag replaces; `message: clear_notification` + `tag` removes), `clickAction`/`url` (tapping the body opens it, same forms as `uri`), `notification_icon` (`mdi:x`), `timeout` (s), `sticky`/`persistent` (banner stays), `push.interruption-level` (`critical` → critical, `time-sensitive` → warning). Top-level `level`/`icon`/`duration` win; other keys ignored. A press fires `mobile_app_notification_action` with `action`, `reply_text`, `message`, `title`, `tag`, `action_N_key/_title/_uri`, `source: tileboard`, `sourceDeviceID` (TileBoard ID), `sourceDeviceName` (config `id` or server config name), so Companion-style `wait_for_trigger` automations work. Once answered (here, on another dashboard, or on a phone: any `mobile_app_notification_action` with a matching action ID) it closes everywhere and history shows the answer. Buttons also on the critical card and in history; the banner timer pauses while a reply is typed. Failed send → Issue, still answerable from history. Use unique IDs (`UNLOCK_{{ context.id }}`).
