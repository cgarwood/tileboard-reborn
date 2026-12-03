import type { MenuConfig } from './menu';
import type { VisibilityConfig } from './visibility';

export interface ScreensaverConfig {
  timeout: number;
  slide_duration?: number;
  media_source: string;
  weather_entity?: string;
  calendars?: ScreensaverCalendarConfig[];
  menus?: ScreensaverMenuConfig[];
  custom_slides?: CustomSlideConfig[];
  /** One "Now Playing" slide per media player, shown while it plays. */
  now_playing?: NowPlayingSlideConfig[];
  backgrounds?: ScreensaverBackgrounds;
  /** Replaces the default overlays (clock, weather, alerts) when given. */
  overlays?: ScreensaverOverlayConfig[];
  /** Overlay modes requested by every slide of a kind, e.g. `{ calendar: { clock: compact } }`. */
  slide_overlays?: SlideOverlayRequests;
}

/** Image URL, state map or `{{ template }}`, resolved like a widget prop. `false` shows the gradient only. */
export type SlideBackground = string | Record<string, string> | false;

export interface ScreensaverBackgrounds {
  /** Resolved against `weather_entity`, so a state map can pick an image per condition. */
  weather?: SlideBackground;
  calendar?: SlideBackground;
  /** Resolved against each menu's entity. */
  menu?: SlideBackground;
  /** Resolved against each custom slide's entity. */
  custom?: SlideBackground;
}

export interface ScreensaverMenuConfig extends MenuConfig {
  /** Overrides `backgrounds.menu` for this menu's slide. */
  background?: SlideBackground;
  /** Overlay modes while this menu's slide is showing. */
  overlays?: OverlayRequests;
}

/** Plain text, a state map or a `{{ template }}`, resolved against the slide's `entity`. */
export type SlideText = string | Record<string, string>;

/** A user-defined slide: the built-in card layout, or the author's own `html` + `css`. */
export interface CustomSlideConfig {
  /**
   * A slide registered by a module resource. Its component gets this config and draws the slide;
   * the text and `html`/`css` options don't apply.
   */
  type?: string;
  /** Entity that `state`/`attributes` and state maps resolve against. The slide is hidden while it's unavailable. */
  entity?: string;
  /** Small uppercase label at the top, e.g. "Joke of the Day". */
  header?: SlideText;
  /** MDI icon (`mdi-...`) shown above the title. */
  icon?: SlideText;
  title?: SlideText;
  /** Main body. The slide is hidden when this resolves to empty. */
  text?: SlideText;
  footer?: SlideText;
  /** Replaces the built-in layout. `{{ }}` results are HTML-escaped; the rest is used as written. */
  html?: string;
  /** Global CSS for this slide. Prefix selectors with the slide's `class` to keep them local. */
  css?: string;
  /** Extra class on the slide's root element. */
  class?: string;
  background?: SlideBackground;
  visibility?: VisibilityConfig;
  /** Seconds on screen. Defaults to twice `slide_duration`, like the other info slides. */
  duration?: number;
  /** Overlay modes while this slide is showing. */
  overlays?: OverlayRequests;
}

/** A full-screen "Now Playing" slide for one media player. */
export interface NowPlayingSlideConfig {
  entity: string;
  /** While it's showing, the screensaver shows only this slide. Default false. */
  takeover?: boolean;
  /** Keep showing while paused. Default false: shown only while playing. */
  paused?: boolean;
  /** Previous / play-pause / next buttons on the slide. Default true. */
  controls?: boolean;
  /** The next item in a Music Assistant player's queue. Default true. */
  up_next?: boolean;
  /** Seconds on screen when it's part of the rotation. Defaults to twice `slide_duration`. */
  duration?: number;
  /** Overlay modes while this slide is showing. */
  overlays?: OverlayRequests;
}

export interface HABrowseMediaChild {
  media_content_id: string;
  can_expand: boolean;
}

export interface HABrowseMediaResult {
  children?: HABrowseMediaChild[];
}

export interface ScreensaverCalendarConfig {
  entity: string;
  name?: string;
  color?: string;
}

// Discriminated union — extend with NewsSlide, AlertSlide, etc.
/** A photo from the `media_source` album. Resolved and signed only when it's about to be shown. */
export interface ImageSlide {
  type: 'image';
  mediaContentId: string;
}

export interface WeatherCurrentSlide {
  type: 'weather-current';
}

export interface WeatherHourlySlide {
  type: 'weather-hourly';
}

export interface WeatherDailySlide {
  type: 'weather-daily';
}

export interface CalendarTodaySlide {
  type: 'calendar-today';
}

export interface CalendarTomorrowSlide {
  type: 'calendar-tomorrow';
}

export interface MenuSlide {
  type: 'menu';
  /** Index into the screensaver `menus` config. */
  index: number;
}

export interface CustomSlide {
  type: 'custom';
  /** Index into the screensaver `custom_slides` config. */
  index: number;
}

export interface NowPlayingSlide {
  type: 'now_playing';
  /** Index into the screensaver `now_playing` config. */
  index: number;
}

export type Slide =
  | CustomSlide
  | NowPlayingSlide
  | ImageSlide
  | WeatherCurrentSlide
  | WeatherHourlySlide
  | WeatherDailySlide
  | CalendarTodaySlide
  | CalendarTomorrowSlide
  | MenuSlide;

/** Named screen areas that screensaver overlays (clock, weather, …) sit in. */
export type OverlayRegion =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type OverlayMode = 'full' | 'compact' | 'hidden';

/** Modes a slide asks for while it's showing, keyed by overlay `id` or type (`clock: compact`). */
export type OverlayRequests = Partial<Record<string, OverlayMode>>;

/** Slide kinds that `slide_overlays` can target. */
export type SlideFamily = 'image' | 'weather' | 'calendar' | 'menu' | 'custom' | 'now_playing';

export type SlideOverlayRequests = Partial<Record<SlideFamily, OverlayRequests>>;

/** One overlay drawn on top of the slides. */
export interface ScreensaverOverlayConfig {
  type: string;
  /** Name that slide `overlays` requests can use instead of the type, to target one of several. */
  id?: string;
  /** Defaults to the overlay type's own region. */
  region?: OverlayRegion;
  /** Mode when no slide asks for another. Default `full`. */
  mode?: OverlayMode;
  /** While the conditions fail the overlay is hidden, whatever the slide asks for. */
  visibility?: VisibilityConfig;
  /** Entity for overlays that show one (e.g. `weather`, which defaults to `weather_entity`). */
  entity?: string;
}

/** `type: next_event`: the next upcoming calendar event(s). */
export interface NextEventOverlayConfig extends ScreensaverOverlayConfig {
  /** Calendars to look in. Defaults to `entity`, then the screensaver's `calendars`. */
  entities?: string[];
  /** Only events starting within this many days: 1 = today, 2 = today and tomorrow. Default: any (up to 30). */
  days?: number;
  /** How many events to show. Default 1. */
  count?: number;
  /** Also show events that have started but not ended. Default false. */
  ongoing?: boolean;
  /** Include all-day events. Default true. */
  all_day?: boolean;
}

/** `type: now_playing`: what a media player (or this tablet's Sendspin player) is playing. */
export interface NowPlayingOverlayConfig extends ScreensaverOverlayConfig {
  /** Keep showing while paused. Default false: shown only while playing. */
  paused?: boolean;
  /** Show the album art. Default true. */
  artwork?: boolean;
}

/** One chip of a `chips` overlay. Text options take plain text, a state map or a `{{ template }}`. */
export interface OverlayChipConfig {
  entity: string;
  /** Label before the state. Default none. */
  name?: SlideText;
  /** Default: the entity's icon. */
  icon?: SlideText;
  /** Default: the entity's state, with its unit. */
  state?: SlideText;
  /** Icon colour. Default white. */
  color?: SlideText;
  /** Round a numeric state to this many decimal places. */
  decimals?: number;
  visibility?: VisibilityConfig;
}

/** `type: chips`: a row of small icon + state pills. */
export interface ChipsOverlayConfig extends ScreensaverOverlayConfig {
  /** Entity ids, or chip configs. */
  entities?: (string | OverlayChipConfig)[];
}

/** `type: custom`: text or HTML from the config, like a small persistent custom slide. */
export interface CustomOverlayConfig
  extends
    ScreensaverOverlayConfig,
    Pick<CustomSlideConfig, 'header' | 'icon' | 'title' | 'text' | 'footer' | 'html' | 'class'> {
  /** CSS scoped to the overlay; `:scope` is the overlay's own element. */
  css?: string;
}
