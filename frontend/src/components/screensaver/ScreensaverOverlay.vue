<template>
  <div ref="overlayEl" class="screensaver-overlay" :style="insetStyle" @click="store.dismiss()">
    <div
      class="screensaver-slides"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @click="onSlidesClick"
    >
      <div
        v-for="(slide, index) in allSlides"
        :key="index"
        class="screensaver-slide"
        :class="{ 'screensaver-slide--active': index === currentSlide }"
        :style="[slideBackgroundStyle(backgroundFor(slide)), slideInsetStyle(index)]"
      >
        <template v-if="isMounted(index)">
          <ScreensaverImageSlide v-if="slide.type === 'image'" :slide="slide" />
          <ScreensaverCurrentConditionsSlide
            v-else-if="slide.type === 'weather-current' && store.weatherEntity"
            :entity-id="store.weatherEntity"
          />
          <ScreensaverHourlyForecastSlide
            v-else-if="slide.type === 'weather-hourly'"
            :forecasts="hourlyForecasts ?? []"
          />
          <ScreensaverDailyForecastSlide
            v-else-if="slide.type === 'weather-daily' && dailyForecastType"
            :forecasts="dailyForecasts ?? []"
            :forecast-type="dailyForecastType"
          />
          <ScreensaverCalendarSlide
            v-else-if="slide.type === 'calendar-today'"
            day="today"
            :events="todayEvents"
            :active="index === currentSlide"
            :requested-space="index === currentSlide ? requestedSpace : undefined"
            :requested-overlays="slideRequestsFor(index, slide)"
            @update:requested-overlays="(r) => setSlideRequests(index, slide, r)"
          />
          <ScreensaverCalendarSlide
            v-else-if="slide.type === 'calendar-tomorrow'"
            day="tomorrow"
            :events="tomorrowEvents"
            :active="index === currentSlide"
            :requested-space="index === currentSlide ? requestedSpace : undefined"
            :requested-overlays="slideRequestsFor(index, slide)"
            @update:requested-overlays="(r) => setSlideRequests(index, slide, r)"
          />
          <ScreensaverMenuSlide
            v-else-if="slide.type === 'menu' && menuStates[slide.index]?.menu"
            :title="menuStates[slide.index]!.title"
            :day="menuStates[slide.index]!.day"
            :date="menuStates[slide.index]!.date"
            :menu="menuStates[slide.index]!.menu!"
          />
          <ScreensaverCustomSlide
            v-else-if="slide.type === 'custom' && customContents[slide.index]?.value"
            :content="customContents[slide.index]!.value!"
            :css="customConfigs[slide.index]?.css"
            :slide-class="customConfigs[slide.index]?.class"
          />
          <ScreensaverNowPlayingSlide
            v-else-if="slide.type === 'now_playing' && nowPlayingConfigs[slide.index]"
            :config="nowPlayingConfigs[slide.index]!"
            :active="index === currentSlide"
          />
        </template>
      </div>
    </div>

    <div
      v-for="region in usedRegions"
      :key="region"
      :ref="(el) => setRegionEl(region, el as HTMLElement | null)"
      class="screensaver-region"
      :class="`screensaver-region--${region}`"
    >
      <Transition
        v-for="overlay in overlaysByRegion[region]"
        :key="overlay.key"
        name="screensaver-overlay"
      >
        <component
          :is="OVERLAY_TYPES[overlay.config.type]!.component"
          v-if="overlayModes[overlay.key] !== 'hidden'"
          :key="overlayModes[overlay.key]"
          :config="overlay.config"
          :mode="overlayModes[overlay.key]"
        />
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useScreensaverStore } from '../../stores/screensaver';
import { useHomeAssistantStore } from '../../stores/home-assistant';
import { useWeatherForecast } from '../../composables/useWeatherForecast';
import { useCalendar } from '../../composables/useCalendar';
import { useCalendarStore } from '../../stores/calendar';
import { calendarColor, calendarName } from '../../utils/calendarEvents';
import { useMinuteClock } from '../../composables/useMinuteClock';
import { localDateStr } from '../../utils/formatters';
import { WeatherEntityFeature } from '../../types/weather';
import type { ForecastType } from '../../types/weather';
import type { CalendarEvent } from '../../types/calendar';
import type { OverlayMode, OverlayRegion, OverlayRequests, Slide } from '../../types/screensaver';
import ScreensaverImageSlide from './ScreensaverImageSlide.vue';
import ScreensaverCurrentConditionsSlide from './ScreensaverCurrentConditionsSlide.vue';
import ScreensaverHourlyForecastSlide from './ScreensaverHourlyForecastSlide.vue';
import ScreensaverDailyForecastSlide from './ScreensaverDailyForecastSlide.vue';
import ScreensaverCalendarSlide from './ScreensaverCalendarSlide.vue';
import ScreensaverMenuSlide from './ScreensaverMenuSlide.vue';
import ScreensaverCustomSlide from './ScreensaverCustomSlide.vue';
import ScreensaverNowPlayingSlide from './ScreensaverNowPlayingSlide.vue';
import { useMenu } from '../../composables/useMenu';
import { useCustomSlide } from '../../composables/useCustomSlide';
import {
  BUILT_IN_BACKGROUNDS,
  slideBackgroundStyle,
  useSlideBackground,
} from '../../composables/useSlideBackground';
import {
  OVERLAY_REGIONS,
  OVERLAY_TYPES,
  placeOverlays,
  overlayMode,
  slideOverlayRequests,
  type PlacedOverlay,
} from '../../utils/screensaverOverlays';
import { evaluateVisibility } from '../../composables/useVisibility';
import { provideScreensaverContext } from '../../composables/useScreensaverContext';
import { useMediaPlayer } from '../../composables/useMediaPlayer';

const store = useScreensaverStore();
const haStore = useHomeAssistantStore();

const currentSlide = ref(0);

// --- Overlays ---
// Overlays (clock, weather, alerts) sit in named regions around the screen edges.

const placedOverlays = computed(() => placeOverlays(store.overlays));

const overlaysByRegion = computed(() => {
  const byRegion: Partial<Record<OverlayRegion, PlacedOverlay[]>> = {};
  for (const overlay of placedOverlays.value) (byRegion[overlay.region] ??= []).push(overlay);
  return byRegion;
});

const usedRegions = computed(() => OVERLAY_REGIONS.filter((r) => overlaysByRegion.value[r]));

// Requests slide components make from their content (see slideOverlayRequests),
// by slide index. Kept here rather than in the slide, so they survive the slide
// unmounting and apply as soon as it's shown again, without the overlays
// flickering back to their base modes first. Tagged with the slide type, since
// an index can hold a different slide after the list changes.
const slideRequests = ref<Record<number, { type: Slide['type']; requests: OverlayRequests }>>({});

function slideRequestsFor(index: number, slide: Slide): OverlayRequests | undefined {
  const entry = slideRequests.value[index];
  return entry?.type === slide.type ? entry.requests : undefined;
}

function setSlideRequests(index: number, slide: Slide, requests: OverlayRequests) {
  slideRequests.value[index] = { type: slide.type, requests };
}

// The active slide can ask for overlays to be compact or hidden (see
// overlayMode for the rules). Failing `visibility` hides an overlay regardless. A mode change
// cross-fades the overlay over the same 1s as the slides; the outgoing copy is
// taken out of the layout at once, so the region measures its new size
// straight away and slides re-fit only once.
function modesFor(slide: Slide | undefined, fromSlide: OverlayRequests | undefined) {
  let own: OverlayRequests | undefined;
  if (slide?.type === 'menu') own = menuConfigs[slide.index]?.overlays;
  else if (slide?.type === 'custom') own = customConfigs[slide.index]?.overlays;
  else if (slide?.type === 'now_playing') own = nowPlayingConfigs[slide.index]?.overlays;
  const requests = slideOverlayRequests(slide, store.slideOverlays, own, fromSlide);
  const modes: Record<number, OverlayMode> = {};
  for (const { key, config } of placedOverlays.value) {
    modes[key] = evaluateVisibility(config.visibility, haStore.states)
      ? overlayMode(config, requests)
      : 'hidden';
  }
  return modes;
}

const overlayModes = computed(() => {
  const slide = allSlides.value[currentSlide.value];
  return modesFor(slide, slide && slideRequestsFor(currentSlide.value, slide));
});

// The modes the active slide would get without its own content-based requests.
const unrequestedModes = computed(() => modesFor(allSlides.value[currentSlide.value], undefined));

// --- Space reservation ---
// Slides keep their content clear of the overlays by padding with the insets
// published here. Overlays are sized in px, so measure the strip each region
// covers (from the screen edge to its far side) rather than guessing in vh.
// An empty region measures as 0.

const INSET_GAP = 16;
const overlayEl = ref<HTMLElement | null>(null);
const regionEls = new Map<OverlayRegion, HTMLElement>();
const insets = ref<Record<string, number> | null>(null);
let regionObserver: ResizeObserver | null = null;

function setRegionEl(region: OverlayRegion, el: HTMLElement | null) {
  const previous = regionEls.get(region);
  if (previous === el) return;
  if (previous) regionObserver?.unobserve(previous);
  if (el) {
    regionEls.set(region, el);
    regionObserver?.observe(el);
  } else {
    regionEls.delete(region);
  }
}

// The top/bottom-center insets measured for each combination of their overlays'
// modes, so the space a slide's requests free up is known even while they apply.
// Cleared when the screen changes size.
const centerInsetCache = ref(new Map<string, number>());
let measuredSize = '';

function centerInsetKey(
  region: 'top-center' | 'bottom-center',
  modes: Record<number, OverlayMode>,
) {
  return `${region}:${(overlaysByRegion.value[region] ?? []).map((o) => modes[o.key]).join(',')}`;
}

function measureInsets() {
  const overlay = overlayEl.value?.getBoundingClientRect();
  if (!overlay) return;
  const size = `${overlay.width}x${overlay.height}`;
  if (size !== measuredSize) {
    measuredSize = size;
    centerInsetCache.value = new Map();
  }
  // Distance from the screen edge to the region's far side, plus a gap; 0 when it's empty.
  const span = (region: OverlayRegion, distance: (r: DOMRect) => number) => {
    const r = regionEls.get(region)?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? Math.ceil(distance(r)) + INSET_GAP : 0;
  };
  const top = (region: OverlayRegion) => span(region, (r) => r.bottom - overlay.top);
  const bottom = (region: OverlayRegion) => span(region, (r) => overlay.bottom - r.top);
  const left = (region: OverlayRegion) => span(region, (r) => r.right - overlay.left);
  const right = (region: OverlayRegion) => span(region, (r) => overlay.right - r.left);
  insets.value = {
    'inset-top': top('top-center'),
    'inset-bottom': bottom('bottom-center'),
    'inset-left': left('middle-left'),
    'inset-right': right('middle-right'),
    'corner-top': Math.max(top('top-left'), top('top-right')),
    'corner-bottom': Math.max(bottom('bottom-left'), bottom('bottom-right')),
  };
  centerInsetCache.value.set(
    centerInsetKey('top-center', overlayModes.value),
    insets.value['inset-top']!,
  );
  centerInsetCache.value.set(
    centerInsetKey('bottom-center', overlayModes.value),
    insets.value['inset-bottom']!,
  );
}

/**
 * How much height the active slide's own requests free up at the top and bottom
 * centre right now (0 when it has none), so it can judge its layout against the
 * space it would have without them. Undefined while that isn't known yet.
 */
const requestedSpace = computed<number | undefined>(() => {
  const live = insets.value;
  if (!live) return undefined;
  let space = 0;
  for (const [region, name] of [
    ['top-center', 'inset-top'],
    ['bottom-center', 'inset-bottom'],
  ] as const) {
    const key = centerInsetKey(region, unrequestedModes.value);
    if (key === centerInsetKey(region, overlayModes.value)) continue;
    const unrequested = centerInsetCache.value.get(key);
    if (unrequested === undefined) return undefined;
    space += unrequested - live[name]!;
  }
  return space;
});

// Unset until measured, so slides fall back to their defaults for the first frame.
const insetStyle = computed(() => {
  if (!insets.value) return undefined;
  const style: Record<string, string> = {};
  for (const [name, px] of Object.entries(insets.value)) style[`--screensaver-${name}`] = `${px}px`;
  return style;
});

// The slide fading out keeps the insets it was laid out with, so it doesn't
// re-fit around the next slide's overlay modes while it's still visible.
const outgoingInsetStyle = ref<Record<string, string> | undefined>(undefined);

function slideInsetStyle(index: number) {
  return index === previousSlide.value && index !== currentSlide.value
    ? outgoingInsetStyle.value
    : undefined;
}

onMounted(() => {
  regionObserver = new ResizeObserver(measureInsets);
  if (overlayEl.value) regionObserver.observe(overlayEl.value);
  regionEls.forEach((el) => regionObserver!.observe(el));
  // A mode change that leaves a region the same size isn't seen by the observer,
  // but its size still needs recording under the new modes. Set up here because
  // overlayModes reads slide state declared further down.
  watch(() => JSON.stringify(overlayModes.value), measureInsets, { flush: 'post' });
});

onUnmounted(() => regionObserver?.disconnect());

// --- Weather entity capability detection ---

const weatherEntity = computed(() =>
  store.weatherEntity ? (haStore.states[store.weatherEntity] ?? null) : null,
);

const supportedFeatures = computed(() => weatherEntity.value?.attributes.supported_features ?? 0);

const supportsHourly = computed(
  () => !!(supportedFeatures.value & WeatherEntityFeature.FORECAST_HOURLY),
);

const dailyForecastType = computed<ForecastType | null>(() => {
  if (supportedFeatures.value & WeatherEntityFeature.FORECAST_DAILY) return 'daily';
  if (supportedFeatures.value & WeatherEntityFeature.FORECAST_TWICE_DAILY) return 'twice_daily';
  return null;
});

// --- Forecast subscriptions (managed at overlay level to avoid per-slide churn) ---

const { forecasts: hourlyForecasts } = useWeatherForecast(
  () => (supportsHourly.value ? (store.weatherEntity ?? undefined) : undefined),
  () => 'hourly',
);

const { forecasts: dailyForecasts } = useWeatherForecast(
  () => store.weatherEntity ?? undefined,
  () => dailyForecastType.value,
);

// --- Calendar subscriptions and event filtering ---

const calendarEntries = store.calendars ?? [];
useCalendar(calendarEntries);
const calendarStore = useCalendarStore();

interface CalendarSlideEvent {
  event: CalendarEvent;
  color: string;
  calendarName: string;
}

// Driven by the minute clock so "today"/"tomorrow" roll over at midnight while the overlay stays up.
const clock = useMinuteClock();
const todayStr = computed(() => localDateStr(clock.value));
const tomorrowStr = computed(() => {
  const d = new Date(clock.value);
  d.setDate(d.getDate() + 1);
  return localDateStr(d);
});

function eventsForDate(dateStr: string): CalendarSlideEvent[] {
  const items: CalendarSlideEvent[] = [];
  calendarEntries.forEach((entry, idx) => {
    if (!entry.entity) return;
    const color = calendarColor(entry, idx, haStore.states);
    const name = calendarName(entry, haStore.states);
    for (const event of calendarStore.events[entry.entity] ?? []) {
      if (event.start.slice(0, 10) === dateStr) items.push({ event, color, calendarName: name });
    }
  });
  items.sort((a, b) => a.event.start.localeCompare(b.event.start));
  return items;
}

const todayEvents = computed<CalendarSlideEvent[]>(() => eventsForDate(todayStr.value));
const tomorrowEvents = computed<CalendarSlideEvent[]>(() => eventsForDate(tomorrowStr.value));

// --- Menus ---

const menuConfigs = store.menus ?? [];
const menuSources = menuConfigs.map((config) => ({ config, ...useMenu(() => config) }));

const menuStates = computed(() =>
  menuSources.map(({ config, day, date, menu }) => ({
    title: config.title ?? haStore.states[config.entity]?.attributes.friendly_name ?? config.entity,
    day: day.value,
    date: date.value,
    menu: menu.value,
  })),
);

const menuSlides = computed<Slide[]>(() =>
  menuStates.value.flatMap((state, index) =>
    state.menu ? [{ type: 'menu' as const, index }] : [],
  ),
);

// --- Custom slides ---

const customConfigs = store.customSlides;
const customContents = customConfigs.map((config) => useCustomSlide(() => config));

const customSlides = computed<Slide[]>(() =>
  customContents.flatMap((content, index) =>
    content.value ? [{ type: 'custom' as const, index }] : [],
  ),
);

// --- Now playing ---
// One slide per configured player, present only while it plays (or is paused, with `paused`).

const nowPlayingConfigs = store.nowPlaying;
const nowPlayingPlayers = nowPlayingConfigs.map((config) => useMediaPlayer(() => config.entity));

// Players often pass through `buffering` or `idle` between tracks, so a slide is only dropped once
// playback has stayed stopped for a few seconds. Otherwise a takeover would flicker out and back.
const NOW_PLAYING_HIDE_DELAY = 5000;
const nowPlayingShown = ref<boolean[]>(nowPlayingConfigs.map(() => false));
const nowPlayingHideTimers: (ReturnType<typeof setTimeout> | null)[] = [];

nowPlayingPlayers.forEach((player, index) => {
  const wanted = () => {
    const state = player.state.value;
    if (state === 'playing' || state === 'buffering') return true;
    return nowPlayingConfigs[index]?.paused === true && state === 'paused';
  };
  watch(
    wanted,
    (want) => {
      const timer = nowPlayingHideTimers[index];
      if (timer) clearTimeout(timer);
      nowPlayingHideTimers[index] = null;
      if (want) nowPlayingShown.value[index] = true;
      else if (nowPlayingShown.value[index]) {
        nowPlayingHideTimers[index] = setTimeout(() => {
          nowPlayingShown.value[index] = false;
        }, NOW_PLAYING_HIDE_DELAY);
      }
    },
    { immediate: true },
  );
});

onUnmounted(() => nowPlayingHideTimers.forEach((timer) => timer && clearTimeout(timer)));

const nowPlayingSlides = computed<Slide[]>(() =>
  nowPlayingShown.value.flatMap((shown, index) =>
    shown ? [{ type: 'now_playing' as const, index }] : [],
  ),
);

/** Slides of players with `takeover`: while any is showing, they're the whole rotation. */
const takeoverSlides = computed(() =>
  nowPlayingSlides.value.filter(
    (slide) => slide.type === 'now_playing' && nowPlayingConfigs[slide.index]?.takeover === true,
  ),
);

// --- Backgrounds ---

const weatherBackground = useSlideBackground(
  () => store.backgrounds.weather,
  () => store.weatherEntity,
  BUILT_IN_BACKGROUNDS.weather,
);

const calendarBackground = useSlideBackground(
  () => store.backgrounds.calendar,
  () => null,
  () => BUILT_IN_BACKGROUNDS.calendar,
);

const menuBackgrounds = menuConfigs.map((config) =>
  useSlideBackground(
    () => config.background ?? store.backgrounds.menu,
    () => config.entity,
    () => BUILT_IN_BACKGROUNDS.menu,
  ),
);

const customBackgrounds = customConfigs.map((config) =>
  useSlideBackground(
    () => config.background ?? store.backgrounds.custom,
    () => config.entity,
    () => [],
  ),
);

function backgroundFor(slide: Slide): string | null {
  switch (slide.type) {
    case 'weather-current':
    case 'weather-hourly':
    case 'weather-daily':
      return weatherBackground.value;
    case 'calendar-today':
    case 'calendar-tomorrow':
      return calendarBackground.value;
    case 'menu':
      return menuBackgrounds[slide.index]?.value ?? null;
    case 'custom':
      return customBackgrounds[slide.index]?.value ?? null;
    default:
      return null;
  }
}

// --- Slide list ---

const weatherSlides = computed<Slide[]>(() => {
  if (!store.weatherEntity) return [];
  const slides: Slide[] = [{ type: 'weather-current' }];
  if (supportsHourly.value) slides.push({ type: 'weather-hourly' });
  if (dailyForecastType.value) slides.push({ type: 'weather-daily' });
  return slides;
});

const calendarSlides = computed<Slide[]>(() => {
  const slides: Slide[] = [];
  if (todayEvents.value.length) slides.push({ type: 'calendar-today' });
  if (tomorrowEvents.value.length) slides.push({ type: 'calendar-tomorrow' });
  return slides;
});

const allSlides = computed<Slide[]>(() => {
  if (takeoverSlides.value.length) return takeoverSlides.value;
  const photos = store.slides;
  const special = [
    ...nowPlayingSlides.value,
    ...weatherSlides.value,
    ...calendarSlides.value,
    ...menuSlides.value,
    ...customSlides.value,
  ];
  if (!special.length) return photos;
  if (!photos.length) return special;

  // Insert special slides as a group after the first third of photos
  const insertAt = Math.ceil(photos.length / 3);
  return [...photos.slice(0, insertAt), ...special, ...photos.slice(insertAt)];
});

watch(allSlides, (slides) => {
  if (currentSlide.value >= slides.length) currentSlide.value = 0;
  // Only start the timer if it isn't already running. HA state updates can
  // trigger this watcher frequently; we don't want to keep resetting the timer.
  if (!slideTimer && slides.length > 1) scheduleNextSlide();
});

// --- Per-slide duration ---
const currentSlideDuration = computed(() => {
  const slide = allSlides.value[currentSlide.value];
  const seconds =
    slide?.type === 'custom'
      ? customConfigs[slide.index]?.duration
      : slide?.type === 'now_playing'
        ? nowPlayingConfigs[slide.index]?.duration
        : undefined;
  if (seconds && seconds > 0) return seconds * 1000;
  return slide?.type !== 'image' ? store.slideSpeedMs * 2 : store.slideSpeedMs;
});

let slideTimer: ReturnType<typeof setTimeout> | null = null;

// Only slides near the current one are mounted: neighbours preload their images for auto-advance
// and swipes, and the previous slide stays until its fade-out ends (it may not be adjacent after a
// jump to a weather slide). Mounting every slide would fetch and decode the whole album at once.
const previousSlide = ref<number | null>(null);

function isMounted(index: number): boolean {
  const n = allSlides.value.length;
  const offset = (index - currentSlide.value + n) % n;
  return offset === 0 || offset === 1 || offset === n - 1 || index === previousSlide.value;
}

function goToSlide(index: number) {
  outgoingInsetStyle.value = insetStyle.value;
  previousSlide.value = currentSlide.value;
  currentSlide.value =
    ((index % allSlides.value.length) + allSlides.value.length) % allSlides.value.length;
}

function scheduleNextSlide() {
  if (slideTimer) clearTimeout(slideTimer);
  slideTimer = null;
  if (allSlides.value.length <= 1) return;
  slideTimer = setTimeout(() => {
    goToSlide(currentSlide.value + 1);
    scheduleNextSlide();
  }, currentSlideDuration.value);
}

onMounted(scheduleNextSlide);
watch(() => store.slideSpeedMs, scheduleNextSlide);
onUnmounted(() => {
  if (slideTimer) clearTimeout(slideTimer);
});

// --- Swipe handling ---

const SWIPE_THRESHOLD = 50;
let swipeStartX = 0;

function onPointerDown(e: PointerEvent) {
  swipeStartX = e.clientX;
}

function onPointerUp(e: PointerEvent) {
  const dx = e.clientX - swipeStartX;
  if (Math.abs(dx) > SWIPE_THRESHOLD) {
    goToSlide(currentSlide.value + (dx < 0 ? 1 : -1));
    scheduleNextSlide();
  }
}

function onSlidesClick(e: MouseEvent) {
  if (Math.abs(e.clientX - swipeStartX) > SWIPE_THRESHOLD) {
    e.stopPropagation();
  }
}

// --- Weather slide navigation ---

function goToNearestWeatherSlide() {
  const weatherIndices = allSlides.value
    .map((slide, i) => ({ slide, i }))
    .filter(({ slide }) => slide.type.startsWith('weather-'))
    .map(({ i }) => i);

  if (!weatherIndices.length) return;

  const currentIsWeather = allSlides.value[currentSlide.value]?.type.startsWith('weather-');

  if (currentIsWeather) {
    const pos = weatherIndices.indexOf(currentSlide.value);
    const next = weatherIndices[(pos + 1) % weatherIndices.length];
    if (next !== undefined) goToSlide(next);
  } else {
    const nearest = weatherIndices.reduce((best, idx) =>
      Math.abs(idx - currentSlide.value) < Math.abs(best - currentSlide.value) ? idx : best,
    );
    goToSlide(nearest);
  }
  scheduleNextSlide();
}

provideScreensaverContext({
  weatherSlideCount: computed(() => weatherSlides.value.length),
  goToNearestWeatherSlide,
});
</script>

<style lang="scss" scoped>
.screensaver-overlay {
  position: fixed;
  inset: 0;
  z-index: 5000;
  background: #000;
  cursor: pointer;
}

.screensaver-slides {
  position: absolute;
  inset: 0;
  touch-action: none;
}

.screensaver-slide {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 1s ease;
  pointer-events: none;

  &--active {
    opacity: 1;
    pointer-events: auto;
  }
}

// Mode changes and hiding cross-fade. The leaving copy is taken out of the flow;
// as an absolutely-positioned flex child it keeps the region's alignment.
.screensaver-region > .screensaver-overlay-enter-active,
.screensaver-region > .screensaver-overlay-leave-active {
  transition: opacity 1s ease;
}

.screensaver-region > .screensaver-overlay-leave-active {
  position: absolute;
}

.screensaver-region > .screensaver-overlay-enter-from,
.screensaver-region > .screensaver-overlay-leave-to {
  opacity: 0;
}

// Each region is a flex stack that owns the screen-edge margins. Regions let
// taps through to the slides; interactive overlays turn pointer events back on.
// `--region-justify` tells content that wraps (like chips) which edge to keep to.
.screensaver-region {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 16px;
  pointer-events: none;

  &--top-left,
  &--top-center,
  &--top-right {
    top: 24px;
  }

  &--bottom-left,
  &--bottom-center,
  &--bottom-right {
    bottom: 32px;
  }

  &--top-left,
  &--middle-left,
  &--bottom-left {
    left: 24px;
    align-items: flex-start;
    --region-justify: flex-start;
  }

  &--top-right,
  &--middle-right,
  &--bottom-right {
    right: 24px;
    align-items: flex-end;
    --region-justify: flex-end;
  }

  // Side regions get half the width (less the margins and a gap), so the two
  // corners of an edge never overlap; long text in them shrinks or ellipsizes.
  &--top-left,
  &--top-right,
  &--middle-left,
  &--middle-right,
  &--bottom-left,
  &--bottom-right {
    max-width: calc(50% - 32px);
  }

  &--middle-left,
  &--middle-right {
    top: 50%;
    transform: translateY(-50%);
  }

  // Center regions span the width and stack horizontally.
  &--top-center,
  &--bottom-center {
    left: 24px;
    right: 24px;
    flex-direction: row;
    justify-content: center;
    --region-justify: center;
  }

  &--top-center {
    align-items: flex-start;
  }

  &--bottom-center {
    align-items: flex-end;
  }
}
</style>
