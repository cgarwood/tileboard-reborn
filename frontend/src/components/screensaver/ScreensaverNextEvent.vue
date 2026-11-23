<template>
  <div
    v-if="upcoming.length"
    class="screensaver-next-event"
    :class="{ 'screensaver-next-event--compact': mode === 'compact' }"
  >
    <div v-for="(item, i) in upcoming" :key="i" class="screensaver-next-event__item">
      <div class="screensaver-next-event__bar" :style="{ background: item.color }" />
      <div class="screensaver-next-event__content">
        <div class="screensaver-next-event__when">{{ item.when }}</div>
        <div class="screensaver-next-event__title">{{ item.event.summary }}</div>
        <div v-if="showCalendarName" class="screensaver-next-event__calendar">
          {{ item.calendarName }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCalendar } from '../../composables/useCalendar';
import { useMinuteClock } from '../../composables/useMinuteClock';
import { useHomeAssistantStore } from '../../stores/home-assistant';
import { useScreensaverStore } from '../../stores/screensaver';
import { calendarColor, calendarName, eventTimeMs, isAllDay } from '../../utils/calendarEvents';
import { shortDateFormat, timeFormat, weekdayFormat } from '../../utils/formatters';
import type { CalendarEntry, CalendarEvent } from '../../types/calendar';
import type { NextEventOverlayConfig, OverlayMode } from '../../types/screensaver';

// Compact puts each event on one line and leaves out the calendar name.
const props = defineProps<{ config: NextEventOverlayConfig; mode: OverlayMode }>();

const haStore = useHomeAssistantStore();
const screensaverStore = useScreensaverStore();

// Calendars named on the overlay borrow name/colour from the screensaver's `calendars` entry for
// the same entity, so an event looks the same here as on the calendar slides.
const configured = screensaverStore.calendars ?? [];
const entityIds = props.config.entities ?? (props.config.entity ? [props.config.entity] : null);
const entries: CalendarEntry[] = entityIds
  ? entityIds.map((entity) => configured.find((c) => c.entity === entity) ?? { entity })
  : configured;
const calendarStore = useCalendar(entries);

// Names help only when there's more than one calendar to tell apart.
const showCalendarName = computed(() => props.mode !== 'compact' && entries.length > 1);

const now = useMinuteClock();

function positive(value: unknown, fallback: number): number {
  return typeof value === 'number' && value > 0 ? Math.floor(value) : fallback;
}

interface UpcomingEvent {
  event: CalendarEvent;
  color: string;
  calendarName: string;
  when: string;
}

const upcoming = computed<UpcomingEvent[]>(() => {
  const nowMs = now.value.getTime();
  const midnight = new Date(now.value);
  midnight.setHours(0, 0, 0, 0);
  // The store only fetches 30 days from midnight, so there's nothing past that anyway.
  const days = positive(props.config.days, 30);
  const limit = new Date(midnight);
  limit.setDate(limit.getDate() + days);
  const limitMs = limit.getTime();
  const ongoing = props.config.ongoing === true;
  const allDay = props.config.all_day !== false;

  const items: (UpcomingEvent & { start: number })[] = [];
  entries.forEach((entry, idx) => {
    for (const event of calendarStore.events[entry.entity] ?? []) {
      if (!allDay && isAllDay(event)) continue;
      const start = eventTimeMs(event.start);
      const end = eventTimeMs(event.end);
      if (start >= limitMs || end <= nowMs) continue;
      if (start < nowMs && !ongoing) continue;
      items.push({
        event,
        start,
        color: calendarColor(entry, idx, haStore.states),
        calendarName: calendarName(entry, haStore.states),
        when: describeWhen(event, start, end, nowMs, midnight),
      });
    }
  });
  items.sort((a, b) => a.start - b.start);
  return items.slice(0, positive(props.config.count, 1));
});

const DAY_MS = 86_400_000;

/** "Today · 5:30 PM", "Tomorrow · All day", "Sat · 9:00 AM", "Now · until 6:00 PM". */
function describeWhen(
  event: CalendarEvent,
  start: number,
  end: number,
  nowMs: number,
  midnight: Date,
): string {
  if (start < nowMs) {
    return isAllDay(event) ? 'Now · All day' : `Now · until ${timeFormat.format(end)}`;
  }
  const time = isAllDay(event) ? 'All day' : timeFormat.format(start);
  // Days from today by calendar date; rounding absorbs a DST hour.
  const startDay = new Date(start);
  startDay.setHours(0, 0, 0, 0);
  const dayOffset = Math.round((startDay.getTime() - midnight.getTime()) / DAY_MS);
  const day =
    dayOffset === 0
      ? 'Today'
      : dayOffset === 1
        ? 'Tomorrow'
        : dayOffset < 7
          ? weekdayFormat.format(start)
          : shortDateFormat.format(start);
  return `${day} · ${time}`;
}
</script>

<style lang="scss" scoped>
.screensaver-next-event {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: min(480px, 100%);
  color: #fff;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
  pointer-events: none;
  user-select: none;

  &__item {
    display: flex;
    align-items: stretch;
    gap: 12px;
    min-width: 0;
  }

  &__bar {
    width: 4px;
    border-radius: 2px;
    flex-shrink: 0;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  }

  &__content {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__when {
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    opacity: 0.8;
  }

  &__title {
    font-size: 1.5rem;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__calendar {
    font-size: 0.85rem;
    opacity: 0.65;
  }

  &--compact {
    gap: 6px;

    .screensaver-next-event__item {
      align-items: center;
      gap: 8px;
    }

    .screensaver-next-event__bar {
      align-self: stretch;
      width: 3px;
    }

    .screensaver-next-event__content {
      flex-direction: row;
      align-items: baseline;
      gap: 8px;
    }

    .screensaver-next-event__when {
      flex-shrink: 0;
    }

    .screensaver-next-event__title {
      font-size: 1.1rem;
    }
  }
}
</style>
