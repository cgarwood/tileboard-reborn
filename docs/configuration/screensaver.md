# Screensaver

TileBoard Reborn includes a screensaver feature that can be configured to display a rotating series of images like a digital picture frame, along with current weather conditions, weather forecasts, upcoming calendar events, menus, what's playing, and slides of your own design.

## Example Configuration

```yaml
screensaver:
  # Timeout (in seconds) before the screensaver activates
  timeout: 300
  # Home Assistant media source containing pictures to display in the screensaver.
  media_source: 'media-source://media_source/local/tileboard/living_room'
  # Slide duration (in seconds) for each image
  slide_duration: 5
  # (Optional) Entity for current weather conditions and forecasts
  weather_entity: weather.nws
  # (Optional) Calendars to show today's and tomorrow's events from.
  calendars:
    - entity: calendar.family
    - entity: calendar.work
      name: Work
      color: '#1e88e5'
  # (Optional) Menus to show, one slide each.
  menus:
    - entity: sensor.sunnyside_menu_lunch_today
      title: Sunnyside Lunch
  # (Optional) Slides of your own, one slide each.
  custom_slides:
    - entity: sensor.joke_of_the_day
      header: Joke of the Day
      icon: mdi-emoticon-happy-outline
      text: '{{ state }}'
  # (Optional) A "Now Playing" slide while a media player plays.
  now_playing:
    - entity: media_player.living_room
```

## Calendars

Each `calendars` entry takes `entity` (required), plus optional `name` and `color`, the same as the [calendar widget](widgets/calendar.md#calendar-entry-options). A "Today's Events" slide is shown when any calendar has events today, and a "Tomorrow's Events" slide when any has events tomorrow.

The events are listed in one column while they fit above the clock. When they don't, they're split into two columns (if the screen is wide enough), and if that still doesn't fit, the slide asks for a compact clock. This is worked out from the space on your screen, so a bigger tablet fits more before it splits. Set `slide_overlays: { calendar: { clock: full } }` to keep the full clock regardless.

## Menus

Each `menus` entry adds a slide showing that day's menu with every section and its sides. It takes the same options as the [menu widget](widgets/menu.md#properties): `entity` (required), `title`, `source`, `tomorrow_entity`, `switch_at`, `fallback_to_tomorrow`, `hide_sections` and `attribute`. `title` defaults to the entity's friendly name.

The slide follows the same rules as the widget for choosing between today's and tomorrow's menu, and is left out when that day has no menu.

A `menus` entry can also take `background`, which overrides `backgrounds.menu` for that slide. See [Backgrounds](#backgrounds). It can also take `overlays`, to shrink or hide the clock and weather while its slide shows. See [Overlays](#overlays).

## Now Playing

Each `now_playing` entry adds a full-screen slide for one media player while it plays: large album art over a blurred copy of it, the title, artist and album, a progress bar, and previous / play-pause / next buttons. In landscape the art is on the left with everything else beside it; in portrait they're stacked.

```yaml
screensaver:
  now_playing:
    - entity: media_player.everywhere
      takeover: true
    - entity: media_player.living_room_appletv
      paused: true
      controls: false
```

| Key | Default | Description |
|---|---|---|
| `entity` | — | The `media_player` to show (required) |
| `takeover` | `false` | While it plays, show only this slide (and any other playing `takeover` slides) instead of the normal rotation. The rotation resumes when playback stops. |
| `paused` | `false` | Keep the slide while paused, not only while playing. |
| `controls` | `true` | Show previous, play/pause and next buttons. Tapping one doesn't close the screensaver. Buttons the player doesn't support are hidden. |
| `up_next` | `true` | Show the next item in the queue, for [Music Assistant](https://music-assistant.io) players. |
| `duration` | 2 × `slide_duration` | Seconds on screen when it's part of the rotation |
| `overlays` | — | Overlay modes while this slide shows. See [Slide requests](#slide-requests). |

- The slide appears as soon as playback starts, and leaves 5 seconds after it stops, so the short pauses between tracks don't remove it.
- Without `takeover`, it joins the weather, calendar and other info slides in the rotation.
- **Up Next:** Home Assistant's `music_assistant.get_queue` provides only the next item and the queue length, not the whole queue, so the slide shows that one item and how many follow it. For players from other integrations, the Up Next section is left out.

## Custom Slides

Each `custom_slides` entry adds a slide you design yourself, for things like a joke of the day, a fun fact or a quote held in a sensor. A slide either fills in the built-in card layout or uses your own `html`.

| Property | Description |
|---|---|
| `type` | A slide added by a module resource. See [Slides from modules](#slides-from-modules). |
| `entity` | Entity that `state`, `attributes` and state maps refer to. While it is `unavailable` or `unknown`, the slide is left out. |
| `header` | Small uppercase label at the top, e.g. `Joke of the Day` |
| `icon` | MDI icon (`mdi-...`), shown large above the text and as a faint watermark |
| `title` | Heading under the icon |
| `text` | Main text, in large type that gets smaller for long text. Line breaks are kept. |
| `footer` | Small line under the text |
| `html` | Your own markup, used instead of the card layout. See [Custom HTML](#custom-html). |
| `css` | Extra CSS for the slide. See [Custom HTML](#custom-html). |
| `class` | Extra CSS class on the slide, for your `css` to target |
| `background` | Background image, overriding `backgrounds.custom`. See [Backgrounds](#backgrounds). |
| `visibility` | Conditions for showing the slide, the same as [widget visibility](widgets/index.md#visibility) |
| `duration` | Seconds on screen. Defaults to twice `slide_duration`, like the other info slides. |
| `overlays` | Modes for the clock and weather while the slide shows, e.g. `{ clock: compact }`. See [Overlays](#overlays). |

`header`, `icon`, `title`, `text` and `footer` each take plain text, a state map (`{ state: value, ..., default: value }`) or a `{{ template }}`, the same as [widget templates](widgets/index.md). A template can use `state`, `attributes`, `entity('sensor.other').state` and `states`, and any JavaScript, which is handy for tidying up scraped sensor text.

The slide is left out when `text` resolves to empty (or `title`, if there is no `text`), so an empty sensor doesn't leave a blank slide.

```yaml
screensaver:
  custom_slides:
    - entity: sensor.wallboard_fun_joke
      header: Joke of the Day
      icon: mdi-emoticon-happy-outline
      # Strip the leading ": " the scraper leaves in the state
      text: '{{ state.replace(/^:\s*/, "") }}'
    - entity: sensor.wallboard_fun_fact
      header: Fun Fact
      icon: mdi-lightbulb-on-outline
      # Keep only the fact, dropping the page text scraped after it
      text: '{{ state.replace(/^:\s*/, "").split(" Journal Entry")[0] }}'
      footer: '{{ new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) }}'
      duration: 20
```

Use single quotes around templates in YAML, so backslashes in a regular expression are kept as written.

### Custom HTML

For a layout of your own, set `html`. It replaces the card layout, and its `{{ templates }}` work the same way. Values from templates are HTML-escaped, so sensor text shows as text and can't break your markup. The rest of `html` is used exactly as written.

`css` is added to the page while the slide is showing. It isn't limited to the slide, so give the slide a `class` and start each selector with it:

```yaml
screensaver:
  custom_slides:
    - entity: sensor.wallboard_fun_joke
      class: joke-slide
      html: |
        <div class="joke-slide__bubble">
          {{ state.replace(/^:\s*/, "").split("? ")[0] }}?
        </div>
        <div class="joke-slide__punchline">
          {{ state.replace(/^:\s*/, "").split("? ").slice(1).join("? ") }}
        </div>
      css: |
        .joke-slide__bubble {
          font-size: 3rem;
          background: rgba(255, 255, 255, 0.12);
          border-radius: 24px;
          padding: 24px 40px;
          max-width: 1000px;
          text-align: center;
        }
        .joke-slide__punchline {
          margin-top: 32px;
          font-size: 2.5rem;
          font-weight: 600;
          color: #ffd54f;
        }
```

To use a custom font in a slide, load it with [`resources`](resources.md#custom-fonts).

The slide centres its content, leaving room at the bottom for the clock. It draws the same dark gradient and background image as the other slides. To replace those, set `background` on `.your-class.custom-slide`.

The screensaver measures the clock, weather and alerts drawn over the slides and publishes the space they take as CSS variables. They follow the slide's [overlay modes](#overlays), so a hidden clock leaves `0px`. Use them in `css` to keep your own layout clear of them. Each one is the distance from the screen edge to the far side of that area, plus a small gap, or `0px` when nothing is there:

| Variable | Space taken by |
|---|---|
| `--screensaver-inset-top` / `--screensaver-inset-bottom` | The overlays centred at the top / bottom edge (the clock is at the bottom) |
| `--screensaver-corner-top` / `--screensaver-corner-bottom` | The taller of the two corners on that edge (weather and alerts are in the top corners) |
| `--screensaver-inset-left` / `--screensaver-inset-right` | The overlays at the middle of the left / right edge |

### Slides from modules

A [module resource](resources.md#custom-screensaver-slides) can add slide types of its own. Set `type` to the name it registered, along with any options the slide reads:

```yaml
screensaver:
  custom_slides:
    - type: solar-flow
      entity: sensor.solar_power
      duration: 20
      overlays: { clock: compact }
      # options for the slide itself
      battery: sensor.battery_level
```

The slide draws everything itself, so `header`, `icon`, `title`, `text`, `footer`, `html` and `css` don't apply. `entity`, `visibility`, `background`, `duration`, `overlays` and `class` work as they do for other custom slides. The slide is left out while its type isn't registered. If no module registers it, a warning is listed in the [Issues](issues.md) dialog.

## Overlays

Overlays are drawn on top of the slides. The clock, the current weather and the weather alert badges are shown by default; the others are added by listing them under `overlays` (see [Choosing and placing overlays](#choosing-and-placing-overlays)).

| Overlay | Where | Modes | Notes |
|---|---|---|---|
| `clock` | Bottom centre | `full`, `compact`, `hidden` | `compact` is a single line with the time only, about a third of the size |
| `weather` | Top right | `full`, `hidden` | Shows `weather_entity`, or the overlay's own `entity`. Tap it to jump to the weather slides |
| `alerts` | Top left | `full`, `hidden` | One badge per active [weather alert](weather-alerts.md). Tap one for details |
| `next_event` | Top left | `full`, `compact`, `hidden` | The next calendar event(s). Not shown by default. See [Next event](#next-event) |
| `now_playing` | Bottom left | `full`, `compact`, `hidden` | What a media player is playing. Not shown by default. See [Now playing](#now-playing) |
| `chips` | Top right | `full`, `compact`, `hidden` | Small icon + state pills for chosen entities. Not shown by default. See [Chips](#chips) |
| `custom` | Top centre | `full`, `compact`, `hidden` | Your own text or HTML, with templates. Not shown by default. See [Custom overlays](#custom-overlays) |

An overlay that doesn't have a `compact` mode is shown in full when asked for `compact`.

### Choosing and placing overlays

To move overlays, change their mode or leave some out, list them under `overlays`. The list replaces the defaults, so include every overlay you want; `overlays: []` shows none. This is the default list:

```yaml
screensaver:
  overlays:
    - type: clock
      region: bottom-center
    - type: weather
      region: top-right
    - type: alerts
      region: top-left
```

Each entry takes:

| Option | Description |
|---|---|
| `type` | **Required.** One of the overlays in the table above |
| `region` | Where on the screen it goes. Defaults to the type's place in the table above. See below. |
| `mode` | `full` (default), `compact` or `hidden`: how it's shown when the slide doesn't ask for something else. A `hidden` overlay can still be shown by a slide's request. |
| `visibility` | Conditions for showing it, the same as [widget visibility](widgets/index.md#visibility). While they fail, the overlay is hidden whatever the slide asks for. |
| `id` | A name for slide requests to use instead of the type, to target one of two overlays of the same type |
| `entity` | For `weather`: the weather entity to show, instead of `weather_entity`. For `next_event`: the calendar to look in. For `now_playing`: the media player. |

The regions are:

```
top-left        top-center        top-right
middle-left                       middle-right
bottom-left     bottom-center     bottom-right
```

Several overlays in one region are stacked in list order: side by side in `top-center` and `bottom-center`, one above the other everywhere else. Slides move their content clear of the top and bottom centre regions. Each corner and middle region takes at most half the screen width, so the two corners of an edge never overlap, and long text in them is cut short. Nothing keeps the corners apart from the centre regions, so check that a corner overlay doesn't run into a wide one in the centre (like the full-size clock) on a narrow screen. Slide content isn't moved for the middle regions; they're meant for small items at the screen's sides.

For example, a small clock at the top, the weather on the left, and the big clock only on photos, with an outdoor weather display at night:

```yaml
screensaver:
  overlays:
    - type: clock
      region: top-center
      mode: compact
    - type: clock
      id: big_clock
      mode: hidden
    - type: weather
      region: top-left
    - type: weather
      region: bottom-right
      entity: weather.backyard
      visibility:
        conditions:
          - entity: sun.sun
            state: below_horizon
  slide_overlays:
    image: { big_clock: full }
```

### Slide requests

Slides can ask for an overlay to be compact or hidden while they're showing. The overlays fade to their new mode along with the slide, and the slide's content moves to use the space. Some slides do this by default:

| Slide | Default request |
|---|---|
| Menu | `clock: compact`, so more of the menu fits |
| Current conditions | `weather: hidden`, since the slide shows the same thing |
| Calendar | `clock: compact`, only when the events don't fit in two columns above the full clock (see [Calendars](#calendars)) |
| Now Playing | `clock: compact` and `now_playing: hidden`, since the slide is a bigger version of that overlay |

These defaults only ever shrink an overlay. They never show one your `overlays` list hides.

Change these, or add your own, with `slide_overlays` for every slide of a kind (`image`, `weather`, `calendar`, `menu`, `custom` or `now_playing`), and `overlays` on a single menu, custom or now playing slide. A slide's own `overlays` win over `slide_overlays`, which wins over the overlay's `mode` and the defaults. Requests are keyed by overlay type (`clock`), or by `id` to target one overlay; an `id` request wins over a type request:

```yaml
screensaver:
  slide_overlays:
    calendar: { clock: compact }
    menu: { clock: full }          # undo the default
  menus:
    - entity: sensor.sunnyside_menu_lunch_today
      overlays:
        clock: hidden
  custom_slides:
    - entity: sensor.joke_of_the_day
      text: '{{ state }}'
      overlays:
        clock: compact
        weather: hidden
```

### Next event

`next_event` shows the next event from your calendars, like "TUE · 5:15 PM  Soccer practice". It uses the screensaver's `calendars` unless you name others, and takes their names and colours from there. When there's nothing to show, it takes no space.

| Option | Default | Description |
|---|---|---|
| `entity` / `entities` | the screensaver's `calendars` | One calendar, or a list of them, to look in |
| `days` | any (up to 30) | Only events starting within this many days: `1` is today only, `2` is today and tomorrow |
| `count` | `1` | How many events to show |
| `ongoing` | `false` | Also show events that have started but not ended, as "Now · until 6:00 PM" |
| `all_day` | `true` | Include all-day events. Today's all-day events count as already started, so they show only with `ongoing: true` |

The calendar name is shown under each event when there's more than one calendar. `compact` puts each event on one line and leaves the name out.

```yaml
screensaver:
  calendars:
    - entity: calendar.family
  overlays:
    - type: clock
    - type: weather
    - type: alerts
    - type: next_event
      days: 1            # today only
      count: 2
```

### Now playing

`now_playing` shows the album art, title and artist of what's playing on a `media_player` entity, or on this tablet's own [Sendspin](sendspin.md) player when no `entity` is given. It's only shown while something is playing, and takes no space otherwise. Sendspin announcements show the announcement text instead.

| Option | Default | Description |
|---|---|---|
| `entity` | this tablet's Sendspin player | The `media_player` entity to follow |
| `paused` | `false` | Keep showing it while paused, with a pause icon |
| `artwork` | `true` | Show the album art |

`compact` puts the title and artist on one line with small artwork. The overlay is at most 400px wide, so in landscape it fits beside the full-size clock. On a narrow portrait screen it runs into the full-size clock, so use a compact clock or another region there:

```yaml
screensaver:
  overlays:
    - type: clock
    - type: weather
    - type: alerts
    - type: now_playing
      entity: media_player.living_room
      region: top-left
```

### Chips

`chips` shows a row of small pills, each with an entity's icon and state, like the indoor temperature or whether the front door is locked. They wrap onto more rows when there isn't room, keeping to the region's edge. List the entities under `entities`, as plain entity ids or with options:

| Option | Default | Description |
|---|---|---|
| `entity` | | **Required.** The entity to show |
| `name` | none | A label before the state |
| `icon` | the entity's icon | MDI icon (`mdi-...`) |
| `state` | the entity's state and unit | The text to show |
| `color` | white | The icon's colour |
| `decimals` | | Round a numeric state to this many decimal places |
| `visibility` | | Conditions for showing this chip, the same as [widget visibility](widgets/index.md#visibility) |

`name`, `icon`, `state` and `color` take text, a state map or a `{{ template }}`, the same as widget options. An entity that doesn't exist is left out and reported in [Issues](issues.md). `compact` makes the chips smaller and leaves out the names.

```yaml
screensaver:
  overlays:
    - type: clock
    - type: weather
    - type: alerts
    - type: chips
      entities:
        - entity: sensor.indoor_temperature
          name: Inside
          decimals: 0
        - entity: lock.front_door
          color: { locked: '#66bb6a', unlocked: '#ef5350' }
        - entity: cover.garage_door
          visibility:
            conditions:
              - entity: cover.garage_door
                state: open
```

### Custom overlays

`custom` shows text or HTML from your config, like a small [custom slide](#custom-slides) that stays on screen. It takes the custom slide options `entity`, `header`, `icon`, `title`, `text`, `footer`, `html`, `css` and `class`, with the same templates and state maps. It's left out while its `entity` is `unavailable` or `unknown`, or when `text` (or `title` if there is no text) is empty, so an announcement from an `input_text` shows only while there is one.

The card layout puts the icon beside the header, title, text and footer, in white text with a shadow like the clock. `compact` leaves out the header and footer and uses smaller type. With `html`, the overlay is a `div` with your markup in it; template values are HTML-escaped, as on slides.

Unlike a slide's, an overlay's `css` applies only to the overlay: each selector is limited to elements inside it, and `:scope` is the overlay's own element. An HTML overlay in `compact` mode has the class `screensaver-custom--compact` for your `css` to use.

```yaml
screensaver:
  overlays:
    - type: clock
    - type: weather
    - type: alerts
    - type: custom
      entity: input_text.announcement
      icon: mdi-bullhorn
      text: '{{ state }}'
    - type: custom
      region: bottom-right
      entity: sensor.indoor_temperature
      html: 'Inside <b>{{ Math.round(state) }}°</b>'
      css: ':scope { background: rgba(0, 0, 0, 0.5); padding: 8px 12px; border-radius: 8px; }'
```

## Backgrounds

The weather, calendar and menu slides each have a built-in background photo. Custom slides have none by default. To use your own, put the images in the server's `media` folder (`data/media/` with Docker), which is served at `/media/`, and set `backgrounds`:

```yaml
screensaver:
  weather_entity: weather.home
  backgrounds:
    # A state map picks an image by the weather entity's condition
    weather:
      sunny: /media/backgrounds/sunny.jpg
      rainy: /media/backgrounds/rain.jpg
      pouring: /media/backgrounds/rain.jpg
      clear-night: /media/backgrounds/night.jpg
      default: /media/backgrounds/weather.jpg
    calendar: /media/backgrounds/kitchen.jpg
    # false shows the plain gradient, with no photo
    menu: false
    # Used by custom slides that don't set their own background
    custom: /media/backgrounds/fun.jpg
  menus:
    - entity: sensor.sunnyside_menu_lunch_today
      background: /media/backgrounds/sunnyside.jpg
```

Each value can be:

- an image URL (`/media/...` or any full `https://` URL)
- a state map, `{ state: url, ..., default: url }`. For `weather` it matches the weather entity's condition (`sunny`, `cloudy`, `partlycloudy`, `rainy`, `pouring`, `snowy`, `fog`, `clear-night`, ...). For a menu or custom slide it matches that slide's entity's state. The calendar slide has no entity, so only `default` applies.
- a `{{ template }}`, the same as [widget templates](widgets/index.md). It can use `entity('sun.sun').state` and so on.
- `false`, for the gradient only

If the image doesn't load, or a state map has no match and no `default`, the slide falls back to the built-in photo. A dark gradient is always drawn over the image so the text stays readable. For tablets, images about 1920px wide (WebP or JPEG, a few hundred KB) work well.
