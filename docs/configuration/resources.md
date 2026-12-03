# Resources

`resources` loads extra stylesheets and scripts into the dashboard. Use stylesheets to add custom fonts, for example in a [custom screensaver slide](screensaver.md#custom-html), or to theme the dashboard with your own CSS. Use scripts to add [custom widgets](#custom-widgets), [more-info views](#custom-more-info-views) and [screensaver slides](#custom-screensaver-slides).

```yaml
resources:
  - url: /local/fonts/fredoka.css
  - url: /local/theme.css
  - url: https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap
    type: css
  - url: /local/widgets/greeting.js
```

| Option | Description |
|---|---|
| `url` | Address of the file. A path such as `/local/theme.css` is loaded from the TileBoard server that served the config, so it works even when the dashboard itself is opened from somewhere else. Full `https://` URLs work too. |
| `type` | `css` or `module`. Optional when the URL ends in `.css` (stylesheet) or `.js`/`.mjs` (module). Required otherwise, such as for Google Fonts URLs. |

Stylesheets load after the dashboard's own styles, in the order listed, so your rules override the defaults. When you reload the config, changes to the list apply straight away. Stylesheets that are still listed stay loaded, and ones you remove are taken away. If a file fails to load, the dashboard carries on without it and lists a warning in the [Issues](issues.md) dialog.

Modules are JavaScript files that add [custom widgets](#custom-widgets), more-info views and screensaver slides. Unlike stylesheets, a module can't be unloaded: when you remove one from the list, or edit the file, reload the page for the change to take effect.

## Hosting files on the TileBoard server

Files in the server's `www` folder are served at `/local/`. With Docker the folder is `data/www/`. The server creates it on first start. For example, `www/fonts/fredoka.css` is served at `/local/fonts/fredoka.css`.

Browsers check for changes to these files every time they're loaded. After you edit a file, reload the config (or the page) to pick up the change.

## Custom fonts

To use a font, first load a stylesheet that defines it, then set `font-family` in your CSS.

### From the TileBoard server

Download the font as `.woff2` files and put them in `www/fonts/` next to a CSS file that declares them:

```
www/
└── fonts/
    ├── fredoka.css
    ├── Fredoka-Regular.woff2
    └── Fredoka-SemiBold.woff2
```

`www/fonts/fredoka.css`:

```css
@font-face {
  font-family: 'Fredoka';
  font-weight: 400;
  font-display: swap;
  src: url('Fredoka-Regular.woff2') format('woff2');
}

@font-face {
  font-family: 'Fredoka';
  font-weight: 600;
  font-display: swap;
  src: url('Fredoka-SemiBold.woff2') format('woff2');
}
```

URLs inside a stylesheet are relative to the stylesheet, so `Fredoka-Regular.woff2` resolves to `/local/fonts/Fredoka-Regular.woff2`.

```yaml
resources:
  - url: /local/fonts/fredoka.css
```

Fonts served this way keep working when the tablet can't reach the internet.

### From a font service

Services such as Google Fonts give you a stylesheet URL. Because it doesn't end in `.css`, set `type: css`:

```yaml
resources:
  - url: https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap
    type: css
```

### Using the font

Once it's loaded, use the font anywhere CSS is accepted, such as a custom slide's `css`:

```yaml
screensaver:
  custom_slides:
    - entity: sensor.wallboard_fun_joke
      class: joke-slide
      html: |
        <div class="joke-slide__text">{{ state }}</div>
      css: |
        .joke-slide__text {
          font-family: 'Fredoka', sans-serif;
          font-size: 3rem;
        }
```

## Theming

A stylesheet can override the CSS variables the dashboard uses for its colors and spacing. Set them on `:root`:

`www/theme.css`:

```css
:root {
  --page-background: #1b1b2f;
  --widget-border-radius: 16px;
  --sensor-widget-background: #3a506b;
  --light-widget-background-on: #e09f3e;
}

body {
  font-family: 'Fredoka', sans-serif;
}
```

| Variable | Used for |
|---|---|
| `--page-background` | Page background |
| `--toolbar-background` | Top toolbar background |
| `--nav-bar-background` | Bottom page nav bar background (default: `var(--toolbar-background)`) |
| `--header-menu-background` | Background of the top bar's ⋮ menu (default: `rgba(0, 0, 0, 0.75)`) |
| `--text-light`, `--text-dark`, `--text-lighter` | Text colors |
| `--widget-title-color`, `--widget-subtitle-color` | Widget title and subtitle text |
| `--widget-border-radius` | Widget corner rounding |
| `--section-padding`, `--section-gap` | Section padding and the gap between widgets |
| `--{type}-widget-background` | Background of each widget type, such as `--sensor-widget-background` or `--climate-widget-background` |
| `--{type}-widget-background-on` | Background of a widget whose entity is on, for `sensor`, `switch`, `light` and `fan` |
| `--climate-heating-background`, `--climate-cooling-background` | Climate widget while heating or cooling |
| `--climate-{action}-color`, `--climate-action-color` | Color of the current `hvac_action` in the climate more-info view, such as `--climate-heating-color` or `--climate-idle-color`; `--climate-action-color` is used for actions without their own variable |
| `--lock-widget-background-locked`, `--lock-widget-background-jammed` | Lock widget states |
| `--level-info`, `--level-success`, `--level-warning`, `--level-error` | Severity colors of [alert](widgets/alert.md) widgets and [notifications](notifications.md) |
| `--level-info-bright`, `--level-success-bright`, `--level-warning-bright`, `--level-error-bright` | Lighter shades of the severity colors, used by [gauge](widgets/gauge.md) rings |

To style one kind of widget, target its `.widget-{type}` class. Widgets also get state classes, such as `state--on`, `state--off` and `state--{state}`:

```css
.widget-sensor .title {
  text-transform: uppercase;
}

.widget-light.state--on {
  box-shadow: 0 0 16px rgba(255, 200, 80, 0.6);
}
```

## Custom widgets

A module resource can add new widget types. Widgets are [Vue 3](https://vuejs.org/) components, and the dashboard gives modules everything they need through `window.tileboard`, including its own copy of Vue, so a module is a plain JavaScript file with no build step.

`www/widgets/greeting.js`:

```js
const { vue, components, useWidget, registerWidget } = window.tileboard;
const { h, computed } = vue;
const { BaseWidget, QCardSection, QIcon } = components;

registerWidget(
  'greeting',
  {
    props: { widget: { type: Object, required: true } },
    setup(props) {
      const { title, state } = useWidget(() => props.widget);
      const text = computed(() => `${props.widget.greeting ?? 'Hello'}, ${title.value}`);
      return () =>
        h(BaseWidget, { widget: props.widget }, () =>
          h(QCardSection, { class: 'widget-body' }, () => [
            h(QIcon, { name: props.widget.icon ?? 'mdi-hand-wave', size: '32px' }),
            h('div', { class: 'title' }, text.value),
            h('div', { class: 'subtitle' }, state.value ?? ''),
          ]),
        );
    },
  },
  { width: 3, height: 2 },
);
```

```yaml
resources:
  - url: /local/widgets/greeting.js
  - url: /local/widgets/greeting.css

pages:
  - name: Home
    sections:
      - widgets:
          - type: greeting
            entity: person.alex
            greeting: Welcome back
```

`www/widgets/greeting.css`:

```css
.widget-greeting {
  background: #3a506b;
  color: white;
}
```

The component gets one prop, `widget`: the widget's config, with any keys you add (such as `greeting` above). Wrap it in `BaseWidget`. That gives it the usual card and the behavior every widget shares: [`tap_action` and `hold_action`](actions.md), the more-info dialog, [restrictions](restrictions.md), the unknown-entity placeholder, the `.widget-{type}` and state classes, and the common `class` and `style` options. The common widget options (`title`, `subtitle`, `visibility`, `grid` and so on) work as they do for built-in widgets.

Write the component with render functions (`h`), as above. Vue's template compiler isn't included in the dashboard, so `template:` strings don't work. If you prefer `.vue` files, build them with a bundler and point the `vue` import at `window.tileboard.vue` (for example, alias `vue` to a file containing `export const { h, ref, computed, defineComponent } = window.tileboard.vue;`).

### Loading

Modules load in the order listed, each after the previous one finishes, so a module can rely on what an earlier one set up. While they load, widgets of a type nobody has registered yet show an empty placeholder. If no module has registered the type after 10 seconds, the widget shows an "Invalid widget type" error. A module that registers it later still replaces the error.

If a module fails to load, or a custom widget throws an error while it starts up, the error is listed in the [Issues](issues.md) dialog and the widget shows a "Custom widget error" card.

### Restrictions

`BaseWidget` already asks for a [restriction](restrictions.md)'s PIN or confirmation before running `tap_action` and `hold_action`, and shows the lock badge. Controls of your own inside the widget, such as a button that calls a service, should ask too. `useRestriction(() => widget)` gives you `isLocked` (a computed ref) and `withUnlock(fn)`, which runs `fn` straight away when the widget isn't locked, and otherwise after the PIN or confirmation:

```js
const { vue, components, useRestriction, useHomeAssistantStore, registerWidget } = window.tileboard;
const { h } = vue;
const { BaseWidget, QBtn } = components;

registerWidget('feeder', {
  props: { widget: { type: Object, required: true } },
  setup(props) {
    const ha = useHomeAssistantStore();
    const { withUnlock } = useRestriction(() => props.widget);
    const feed = (event) => {
      event.stopPropagation(); // don't also run the card's tap_action
      withUnlock(() => ha.callService('button', 'press', { entity_id: props.widget.entity }));
    };
    return () =>
      h(BaseWidget, { widget: props.widget }, () =>
        h(QBtn, { label: 'Feed', icon: 'mdi-fish', onClick: feed }),
      );
  },
});
```

```yaml
- type: feeder
  entity: button.fish_feeder
  restriction: child-lock
```

The restriction comes from the widget's `restriction` option. To use one from somewhere else, pass any object with a `restriction` key: `useRestriction(() => ({ restriction: 'child-lock' }))`.

## Custom more-info views

`registerMoreInfo(name, component, options)` adds a view to the [more-info dialog](more-info.md). The dialog shows it for widgets with `more_info.type: <name>`, and for every entity of the `domains` listed in `options`, in place of the built-in view:

```js
const { vue, components, useHomeAssistantStore, registerMoreInfo } = window.tileboard;
const { h, computed } = vue;
const { QBtn } = components;

registerMoreInfo(
  'vacuum',
  {
    props: { entityId: String, widget: Object, config: Object },
    setup(props) {
      const ha = useHomeAssistantStore();
      const entity = computed(() => ha.states[props.entityId]);
      const call = (service) => ha.callService('vacuum', service, { entity_id: props.entityId });
      return () =>
        h('div', { class: 'vacuum-more-info' }, [
          h('div', `Battery: ${entity.value?.attributes.battery_level ?? '?'}%`),
          h(QBtn, { label: 'Start', onClick: () => call('start') }),
          h(QBtn, { label: 'Dock', onClick: () => call('return_to_base') }),
        ]);
    },
  },
  { domains: ['vacuum'] },
);
```

The component gets these props:

| Prop | Description |
|---|---|
| `entityId` | The entity the dialog is for, or `null` when a widget without an entity opened it. |
| `widget` | The config of the widget that opened the dialog, or `undefined` (for example when a [`more_info` action](actions.md) names another entity). |
| `config` | The widget's `more_info` options, including any keys of your own. |

The dialog draws the header (title, subtitle, close button) and a scrolling area under it. Your component fills that area.

| Option | Description |
|---|---|
| `domains` | Entity domains, such as `vacuum`, that show this view by default. Built-in domains (`light`, `climate`, ...) can be taken over too. A widget's `more_info.type` still wins. |
| `wide` | `true` makes the dialog wider in landscape (820px instead of 480px), as for media players. |

Names follow the same rules as widget types. The built-in view names (`light`, `climate`, `number`, `weather`, `media_player`, `sensor`) can't be used. While modules load, a dialog asking for a view nobody has registered yet shows a spinner. If the view throws an error while it starts up, the dialog shows an error message and the error is listed in Issues.

## Custom screensaver slides

`registerSlide(name, component)` adds a slide type for [`custom_slides`](screensaver.md#slides-from-modules) entries with `type: <name>`:

```js
const { vue, useHomeAssistantStore, registerSlide } = window.tileboard;
const { h, computed } = vue;

registerSlide('solar-flow', {
  props: { config: Object, active: Boolean },
  emits: ['update:requested-overlays'],
  setup(props) {
    const ha = useHomeAssistantStore();
    const power = computed(() => ha.states[props.config.entity]?.state ?? '?');
    return () =>
      h('div', { class: 'solar-flow' }, [
        h('div', { class: 'solar-flow__value' }, `${power.value} W`),
        h('div', { class: 'solar-flow__label' }, 'Solar'),
      ]);
  },
});
```

| Prop | Description |
|---|---|
| `config` | The `custom_slides` entry, including any keys of your own. |
| `active` | `true` while the slide is the one on screen. Neighbouring slides are mounted ahead of time, so use it to start animations or polling only when the slide shows. |

The slide fills the screen, over the same dark gradient and `background` image as the other custom slides. The image URL is in the CSS variable `--slide-bg`, for a backdrop of your own. Keep content clear of the clock and other overlays with the [overlay CSS variables](screensaver.md#custom-html), such as `padding-bottom: var(--screensaver-inset-bottom)`.

To ask for overlay modes from what the slide shows (say, a compact clock when there's a lot to fit), emit `update:requested-overlays` with requests like `{ clock: 'compact' }`. They work like the built-in slides' own requests: they can only shrink an overlay, and the entry's `overlays` option overrides them. For a fixed request, use `overlays` in the config instead.

Tapping a slide closes the screensaver. For a control that shouldn't, call `event.stopPropagation()` in its handler.

If the slide throws an error while it starts up, it's left blank and the error is listed in Issues.

Modules from another server must be served with CORS headers. Files under `/local/` already are.

### `window.tileboard`

| Member | Description |
|---|---|
| `registerMoreInfo(name, component, options)` | Adds a more-info view. See [Custom more-info views](#custom-more-info-views). |
| `registerSlide(name, component)` | Adds a screensaver slide type. See [Custom screensaver slides](#custom-screensaver-slides). |
| `registerWidget(type, component, grid)` | Adds a widget type. `type` uses lowercase letters, digits, `_` and `-`, and starts with a letter. Built-in types can't be replaced. `grid` is the default size, `{ width, height }` in grid cells (both default to 2). Returns `false`, and lists a warning in Issues, if the type wasn't added. Registering the same custom type again replaces it. |
| `vue` | The dashboard's Vue (`h`, `ref`, `computed`, `watch`, `defineComponent`, ...). |
| `components` | `BaseWidget`, plus the Quasar components `QBtn`, `QCardSection`, `QIcon`, `QSlider`, `QSpinner` and `QToggle`. Icons use [Material Design Icons](https://pictogrammers.com/library/mdi/) names (`mdi-*`). |
| `useWidget(() => widget)` | The widget's resolved options, as computed refs: `entity`, `state`, `stateDisplay`, `title`, `subtitle`, `icon`, `unitOfMeasurement`, `isOn` and more. `title` and `subtitle` have [templates](widgets/index.md#dynamic-properties) evaluated. `resolveCtx` is the context for `resolveWidgetProp`. |
| `resolveWidgetProp(value, ctx)` | Resolves one of your own options the way `title` is resolved: a string with `{{ }}` templates, or a map from state to value. Pass `useWidget(...).resolveCtx.value` as `ctx`. |
| `useHomeAssistantStore()` | The Home Assistant connection. `states` (all entities by id), `connected`, `entitiesLoaded`, and `callService(domain, service, data)`. |
| `useActionExecutor()` | `executeActions(actions)` runs [actions](actions.md), in any form `tap_action` accepts. |
| `useMoreInfoStore()` | `open(entityId, widget)` opens the more-info dialog. |
| `useRestriction(() => widget)` | `isLocked` and `withUnlock(fn)` for the widget's [restriction](#restrictions). |
| `formatEntityState(entity)` | An entity's state worded for display, as the built-in widgets show it. |
| `useMinuteClock()` | A ref holding the current time, updated once a minute. |
| `apiVersion` | `1`. Raised only if something is removed or changed incompatibly. |

Call `useWidget`, `useRestriction`, the stores and `useMinuteClock` inside your component's `setup`.
