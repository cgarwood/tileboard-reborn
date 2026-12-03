<template>
  <div ref="rootEl" class="calendar-slide">
    <q-icon
      v-if="day === 'tomorrow'"
      name="mdi-arrow-right-bold-circle-outline"
      class="cal-slide__arrow-watermark"
    />
    <div ref="headerEl" class="cal-slide__header">
      {{ day === 'today' ? "Today's Events" : "Tomorrow's Events" }}
    </div>
    <div class="cal-slide__date">{{ dateLabel }}</div>
    <div
      ref="listEl"
      class="cal-slide__list"
      :class="{ 'cal-slide__list--columns': columns === 2, 'cal-slide__list--clipped': clipped }"
      :style="columns === 2 ? { gridTemplateRows: `repeat(${rows}, auto)` } : undefined"
    >
      <div v-for="(item, i) in events" :key="i" class="cal-slide__item">
        <div class="cal-slide__color-bar" :style="{ background: item.color }" />
        <div class="cal-slide__content">
          <div class="cal-slide__time">{{ formatTime(item.event) }}</div>
          <div class="cal-slide__title">{{ item.event.summary }}</div>
          <div v-if="item.calendarName" class="cal-slide__calendar">{{ item.calendarName }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { CalendarEvent } from '../../types/calendar';
import type { OverlayRequests } from '../../types/screensaver';
import { longDateFormat, timeFormat } from '../../utils/formatters';

interface CalendarSlideEvent {
  event: CalendarEvent;
  color: string;
  calendarName: string;
}

const props = defineProps<{
  day: 'today' | 'tomorrow';
  events: CalendarSlideEvent[];
  /** Whether this is the slide on screen. The layout is only decided then. */
  active?: boolean;
  /** Height the slide's requested overlay modes free up right now; undefined while unknown. */
  requestedSpace?: number | undefined;
  /** The overlay modes this slide last asked for (kept by the overlay across remounts). */
  requestedOverlays?: OverlayRequests | undefined;
}>();

const emit = defineEmits<{ 'update:requestedOverlays': [requests: OverlayRequests] }>();

const dateLabel = computed(() => {
  const d = new Date();
  if (props.day === 'tomorrow') d.setDate(d.getDate() + 1);
  return longDateFormat.format(d);
});

function isAllDay(event: CalendarEvent): boolean {
  return !event.start.includes('T');
}

function formatTime(event: CalendarEvent): string {
  if (isAllDay(event)) return 'All day';
  const start = new Date(event.start);
  const end = new Date(event.end);
  return `${fmtTime(start)} – ${fmtTime(end)}`;
}

function fmtTime(d: Date): string {
  return timeFormat.format(d);
}

// --- Fitting ---
// The events go in one column while they fit above the clock, then in two
// columns, and only then does the slide ask for a compact clock. Each step is
// judged against the room the slide would have *without* its request, so
// shrinking the clock never makes it change its mind and grow the clock again.

/** Narrowest a column may get before two columns aren't worth it. */
const MIN_COLUMN_WIDTH = 300;
/** Room the two-column list leaves at the sides (matches its CSS width). */
const LIST_MARGIN = 64;
const COLUMN_GAP = 16;
const COMPACT_CLOCK: OverlayRequests = { clock: 'compact' };

const rootEl = ref<HTMLElement | null>(null);
const headerEl = ref<HTMLElement | null>(null);
const listEl = ref<HTMLElement | null>(null);
// Start in the layout that went with the last request, so a slide coming back
// into view doesn't change layout as it fades in.
const columns = ref<1 | 2>(props.requestedOverlays?.clock === 'compact' ? 2 : 1);
// Still overflowing in the last layout: fade the bottom out instead of hard-cutting.
const clipped = ref(false);
const rows = computed(() => Math.ceil(props.events.length / 2));

/** Height the list may grow to: its own, plus the slack around the centred content. */
function availableHeight(root: HTMLElement, header: HTMLElement, list: HTMLElement): number {
  const style = getComputedStyle(root);
  const content =
    root.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const used = list.getBoundingClientRect().bottom - header.getBoundingClientRect().top;
  return list.clientHeight + Math.max(0, content - used);
}

function canSplit(root: HTMLElement): boolean {
  const style = getComputedStyle(root);
  const width = root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  return props.events.length > 1 && width - LIST_MARGIN >= 2 * MIN_COLUMN_WIDTH + COLUMN_GAP;
}

let fitRun = 0;

async function refit() {
  const root = rootEl.value;
  const header = headerEl.value;
  const list = listEl.value;
  if (!props.active || !root || !header || !list) return;
  const run = ++fitRun;
  const asking = props.requestedOverlays?.clock === 'compact';
  if (props.requestedSpace === undefined && asking) {
    // How much room the compact clock frees isn't known (e.g. just after the
    // screen changed size): drop the request and decide again once measured.
    emit('update:requestedOverlays', {});
    return;
  }
  const freed = props.requestedSpace ?? 0;
  const fits = () => list.scrollHeight <= availableHeight(root, header, list) - freed + 1;

  columns.value = 1;
  clipped.value = false;
  await nextTick();
  if (run !== fitRun) return;
  let compact = false;
  if (!fits()) {
    if (canSplit(root)) {
      columns.value = 2;
      await nextTick();
      if (run !== fitRun) return;
    }
    compact = !fits();
  }
  clipped.value = list.scrollHeight > availableHeight(root, header, list) + 1;
  if (compact !== asking) emit('update:requestedOverlays', compact ? COMPACT_CLOCK : {});
}

// The event list is rebuilt on unrelated state changes, so only refit when what's shown changes.
watch(
  () =>
    props.events
      .map(({ event, calendarName }) => [event.start, event.end, event.summary, calendarName])
      .flat()
      .join('|'),
  refit,
);
watch(() => [props.active, props.requestedSpace], refit);

// The root's content box changes with the overlay insets (its padding) as well
// as on screen resize, so watching it covers both.
let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(() => void refit());
  if (rootEl.value) observer.observe(rootEl.value);
  void refit();
});
onUnmounted(() => observer?.disconnect());
</script>

<style lang="scss" scoped>
@use '../../css/screensaver' as *;

.calendar-slide {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(160deg, rgba(10, 22, 40, 0.8) 0%, rgba(22, 32, 50, 0.8) 100%),
    var(--slide-bg, none) center / cover no-repeat;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  @include clear-overlays;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
  pointer-events: none;
  user-select: none;
}

.cal-slide {
  &__arrow-watermark {
    position: absolute;
    bottom: -180px;
    left: -180px;
    font-size: 980px;
    opacity: 0.08;
    pointer-events: none;
  }

  &__header,
  &__date {
    flex-shrink: 0;
  }

  &__header {
    font-size: 1.4rem;
    font-weight: 300;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    opacity: 0.55;
  }

  &__date {
    font-size: 1.1rem;
    opacity: 0.6;
    margin-top: -24px;
    letter-spacing: 0.05em;
  }

  // Takes whatever height is left (and no more), so overflow is measurable
  // and never pushes the header off the top.
  &__list {
    flex: 0 1 auto;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 480px;
    max-width: 700px;

    // Column-major, so the events read down the first column, then the second.
    &--columns {
      display: grid;
      grid-auto-flow: column;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-content: start;
      column-gap: 16px;
      min-width: 0;
      max-width: none;
      width: min(1100px, calc(100% - 64px));
    }

    &--clipped {
      mask-image: linear-gradient(to bottom, #000 calc(100% - 3em), transparent);
    }
  }

  &__item {
    flex-shrink: 0;
    display: flex;
    align-items: stretch;
    gap: 16px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    padding: 12px 20px 12px 0;
    overflow: hidden;
  }

  &__color-bar {
    width: 5px;
    border-radius: 0 3px 3px 0;
    flex-shrink: 0;
    align-self: stretch;
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__time {
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    opacity: 0.55;
  }

  &__title {
    flex-shrink: 0;
    font-size: 1.05rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__calendar {
    font-size: 0.78rem;
    opacity: 0.45;
    margin-top: 1px;
  }
}

// Portrait: the 480px minimum is wider than most portrait tablets.
:root.layout--portrait .cal-slide__list:not(.cal-slide__list--columns) {
  min-width: 0;
  width: min(700px, calc(100% - 64px));
}
</style>
