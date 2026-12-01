import type { Component } from 'vue';
import type {
  OverlayMode,
  OverlayRegion,
  OverlayRequests,
  ScreensaverOverlayConfig,
  Slide,
  SlideFamily,
} from '../types/screensaver';
import { useIssuesStore } from '../stores/issues';
import ScreensaverClock from '../components/screensaver/ScreensaverClock.vue';
import ScreensaverWeather from '../components/screensaver/ScreensaverWeather.vue';
import ScreensaverAlerts from '../components/screensaver/ScreensaverAlerts.vue';
import ScreensaverNextEvent from '../components/screensaver/ScreensaverNextEvent.vue';
import ScreensaverNowPlaying from '../components/screensaver/ScreensaverNowPlaying.vue';
import ScreensaverChips from '../components/screensaver/ScreensaverChips.vue';
import ScreensaverCustom from '../components/screensaver/ScreensaverCustom.vue';

/**
 * A screensaver overlay type. The component receives the overlay's `config`
 * and its resolved `mode` ('full' or one of `modes`), and renders only its
 * content: the region container positions it and handles 'hidden'.
 */
export interface OverlayDefinition {
  component: Component;
  defaultRegion: OverlayRegion;
  /** Modes the overlay supports besides 'full' and 'hidden'. */
  modes: readonly OverlayMode[];
}

export const OVERLAY_TYPES: Record<string, OverlayDefinition> = {
  clock: { component: ScreensaverClock, defaultRegion: 'bottom-center', modes: ['compact'] },
  weather: { component: ScreensaverWeather, defaultRegion: 'top-right', modes: [] },
  alerts: { component: ScreensaverAlerts, defaultRegion: 'top-left', modes: [] },
  next_event: { component: ScreensaverNextEvent, defaultRegion: 'top-left', modes: ['compact'] },
  now_playing: {
    component: ScreensaverNowPlaying,
    defaultRegion: 'bottom-left',
    modes: ['compact'],
  },
  chips: { component: ScreensaverChips, defaultRegion: 'top-right', modes: ['compact'] },
  custom: { component: ScreensaverCustom, defaultRegion: 'top-center', modes: ['compact'] },
};

/** The layout used when the config doesn't list overlays. */
export const DEFAULT_OVERLAYS: readonly ScreensaverOverlayConfig[] = [
  { type: 'clock' },
  { type: 'weather' },
  { type: 'alerts' },
];

/** Region render order. Overlays within a region keep their config order. */
export const OVERLAY_REGIONS: readonly OverlayRegion[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

/**
 * Modes each slide type asks for unless the config says otherwise. Kept here,
 * not in the slide components, so slides don't need to know about overlays.
 * These only ever shrink an overlay: they never show one the config hid.
 */
const BUILT_IN_SLIDE_REQUESTS: Partial<Record<Slide['type'], OverlayRequests>> = {
  // The menu needs the height; a one-line clock leaves room for more of it.
  menu: { clock: 'compact' },
  // The slide shows the same conditions as the corner widget, only bigger.
  'weather-current': { weather: 'hidden' },
  // The slide is a bigger now-playing card; a one-line clock leaves room for the art.
  now_playing: { clock: 'compact', now_playing: 'hidden' },
};

export function slideFamily(type: Slide['type']): SlideFamily {
  if (type.startsWith('weather-')) return 'weather';
  if (type.startsWith('calendar-')) return 'calendar';
  return type as SlideFamily;
}

export interface SlideRequests {
  /** The slide type's built-in request. */
  builtIn: OverlayRequests;
  /** `slide_overlays` for the slide's family, overridden by the slide's own `overlays`. */
  configured: OverlayRequests;
}

const MODE_RANK: Record<OverlayMode, number> = { full: 0, compact: 1, hidden: 2 };

/**
 * The overlay modes `slide` asks for. `slideRequests` are the ones the slide
 * component makes itself from its content (like the calendar slide asking for a
 * compact clock when its events don't fit). They count as built-in requests:
 * they only shrink an overlay, and a configured request overrides them.
 */
export function slideOverlayRequests(
  slide: Slide | undefined,
  familyRequests: Partial<Record<SlideFamily, OverlayRequests>>,
  ownRequests: OverlayRequests | undefined,
  slideRequests?: OverlayRequests,
): SlideRequests {
  if (!slide) return { builtIn: {}, configured: {} };
  const builtIn: OverlayRequests = { ...BUILT_IN_SLIDE_REQUESTS[slide.type] };
  for (const [key, mode] of Object.entries(slideRequests ?? {})) {
    const current = builtIn[key];
    if (mode && (!current || MODE_RANK[mode] > MODE_RANK[current])) builtIn[key] = mode;
  }
  return {
    builtIn,
    configured: { ...familyRequests[slideFamily(slide.type)], ...ownRequests },
  };
}

/**
 * The mode an overlay renders in while a slide is showing. A configured
 * request (by the overlay's `id`, then its type) wins outright. Otherwise the
 * overlay's own `mode` applies, shrunk further if the slide type asks.
 */
export function overlayMode(
  config: ScreensaverOverlayConfig,
  requests: SlideRequests,
): OverlayMode {
  const pick = (r: OverlayRequests) =>
    (config.id !== undefined ? r[config.id] : undefined) ?? r[config.type];
  const configured = pick(requests.configured);
  if (configured !== undefined) return resolveOverlayMode(config.type, configured);
  const base = resolveOverlayMode(config.type, config.mode);
  const builtIn = pick(requests.builtIn);
  if (builtIn === undefined) return base;
  const shrunk = resolveOverlayMode(config.type, builtIn);
  return MODE_RANK[shrunk] > MODE_RANK[base] ? shrunk : base;
}

/** The mode an overlay renders in. Modes the type doesn't support fall back to 'full'. */
export function resolveOverlayMode(type: string, requested: unknown): OverlayMode {
  if (requested === 'hidden') return 'hidden';
  if (requested === 'compact') {
    return OVERLAY_TYPES[type]?.modes.includes('compact') ? 'compact' : 'full';
  }
  if (requested !== undefined && requested !== 'full') {
    reportOverlayIssue(`Unknown screensaver overlay mode ${quote(requested)} for ${type}`);
  }
  return 'full';
}

export function reportOverlayIssue(message: string) {
  useIssuesStore().report('config', message, { level: 'warning' });
}

/** A config value for an issue message: `"tiny"`, `42`, `undefined`. */
function quote(value: unknown): string {
  return JSON.stringify(value) ?? 'undefined';
}

export interface PlacedOverlay {
  /** Position in the config list; stable for the life of the screensaver. */
  key: number;
  config: ScreensaverOverlayConfig;
  region: OverlayRegion;
}

/** Checks the configured overlays (or the defaults) and settles each one's region. */
export function placeOverlays(configured: unknown): PlacedOverlay[] {
  const configs = configured ?? DEFAULT_OVERLAYS;
  if (!Array.isArray(configs)) {
    reportOverlayIssue('Screensaver `overlays` must be a list');
    return [];
  }
  const placed: PlacedOverlay[] = [];
  configs.forEach((config: ScreensaverOverlayConfig, key) => {
    const definition = OVERLAY_TYPES[config?.type];
    if (!definition) {
      reportOverlayIssue(`Unknown screensaver overlay type ${quote(config?.type)}`);
      return;
    }
    let region = config.region ?? definition.defaultRegion;
    if (!OVERLAY_REGIONS.includes(region)) {
      reportOverlayIssue(`Unknown screensaver overlay region ${quote(region)} for ${config.type}`);
      region = definition.defaultRegion;
    }
    placed.push({ key, config, region });
  });
  return placed;
}
