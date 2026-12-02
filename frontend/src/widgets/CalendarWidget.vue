<template>
  <BaseWidget :widget="widget" :style="backgroundStyle">
    <q-card-section class="widget-body q-pa-none cal-widget">
      <!-- Event list -->
      <!-- Plain elements styled like Quasar's dense q-list, not q-item/q-item-section/q-item-label:
           those are 6 components per event, and the list can hold dozens of events. -->
      <div class="cal-widget__scroll-wrap">
        <div class="cal-widget__scroll">
          <div class="cal-widget__list">
            <template v-if="sortedEvents.length">
              <div
                v-for="item in sortedEvents"
                :key="item.key"
                class="cal-widget__item"
                @click.stop="openDetail(item)"
              >
                <div class="cal-widget__color-bar" :style="{ background: item.color }" />
                <div class="cal-widget__main">
                  <div class="cal-widget__event-title ellipsis">{{ item.event.summary }}</div>
                  <div class="cal-widget__event-time">{{ item.timeText }}</div>
                </div>
                <div v-if="item.calendarName" class="cal-widget__cal-name">
                  <div class="cal-widget__caption">{{ item.calendarName }}</div>
                </div>
              </div>
            </template>
            <div v-else class="cal-widget__empty">
              <div class="cal-widget__caption">No upcoming events</div>
            </div>
          </div>
        </div>

        <div class="cal-widget__fade" />
      </div>

      <div class="label-group">
        <div v-if="subtitle" class="subtitle">{{ subtitle }}</div>
        <div class="title ellipsis">{{ title }}</div>
      </div>
    </q-card-section>
  </BaseWidget>
  <MoreInfoCalendarEvent
    v-if="selectedItem"
    :event="selectedItem.event"
    :color="selectedItem.color"
    :calendar-name="selectedItem.calendarName"
    @hide="selectedItem = null"
  />
</template>

<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('calendar', { width: 4, height: 4 });
</script>

<script setup lang="ts">
import { ref, computed } from 'vue';
import BaseWidget from '../components/BaseWidget.vue';
import MoreInfoCalendarEvent from '../components/more-info/MoreInfoCalendarEvent.vue';
import { useWidget } from '../composables/useWidget';
import { useCalendar } from '../composables/useCalendar';
import { useMinuteClock } from '../composables/useMinuteClock';
import { useHomeAssistantStore } from '../stores/home-assistant';
import type { Widget } from '../types/widgets';
import type { CalendarEntry, CalendarEvent } from '../types/calendar';
import { shortDateFormat, timeFormat } from '../utils/formatters';
import { collectCalendarEvents, isAllDay, type CalendarItem } from '../utils/calendarEvents';

type EventItem = CalendarItem & { key: string; timeText: string };

const props = defineProps<{ widget: Widget }>();

const { title, subtitle, backgroundStyle } = useWidget(() => props.widget);
const haStore = useHomeAssistantStore();

const entries = computed<CalendarEntry[]>(
  () => (props.widget.calendars as CalendarEntry[] | undefined) ?? [],
);

const calendarStore = useCalendar(entries.value);

// Re-evaluate once a minute so ended events drop off and "Today" labels roll over.
const clock = useMinuteClock();

// Events that haven't ended, soonest first, with their time text formatted once here rather than
// in the template on every render.
const sortedEvents = computed<EventItem[]>(() => {
  const now = clock.value;
  return collectCalendarEvents(
    entries.value,
    calendarStore.events,
    haStore.states,
    (item) => !(item.end < now.getTime()),
  ).map((item) => ({
    ...item,
    key: `${item.entity}-${item.event.summary}-${item.event.start}`,
    timeText: formatEventTime(item.event, now),
  }));
});

const selectedItem = ref<EventItem | null>(null);

function openDetail(item: EventItem) {
  selectedItem.value = item;
}

function formatEventTime(event: CalendarEvent, today: Date): string {
  if (isAllDay(event)) {
    const d = new Date(event.start + 'T00:00:00');
    return shortDateFormat.format(d) + ' · All day';
  }
  const start = new Date(event.start);
  const isToday = start.toDateString() === today.toDateString();
  const datePart = isToday ? 'Today' : shortDateFormat.format(start);
  return `${datePart} · ${timeFormat.format(start)}–${timeFormat.format(new Date(event.end))}`;
}
</script>

<style lang="scss">
.widget-calendar {
  background: var(--calendar-widget-background);
  color: var(--text-light);
}
</style>

<style lang="scss" scoped>
.cal-widget {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__scroll-wrap {
    flex: 1;
    min-height: 0;
    position: relative;
  }

  // Native scrolling instead of q-scroll-area. Like q-scroll-area, the scrollbar takes no space.
  &__scroll {
    height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__list {
    padding: 4px 0;
  }

  &__fade {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 40px;
    background: linear-gradient(to bottom, transparent, var(--calendar-widget-background));
    pointer-events: none;
    z-index: 1;
  }

  :deep(.label-group) {
    position: relative;
    bottom: auto;
    left: auto;
    right: auto;
    padding: 4px 6px 6px;
    flex-shrink: 0;
  }

  // The rows below reproduce the computed styles of the dense q-item/q-item-section/q-item-label
  // markup they replaced, so the list looks the same.
  &__item {
    position: relative;
    display: flex;
    flex-wrap: nowrap;
    padding: 2px 16px 2px 0;
    min-height: 48px;
    cursor: pointer;
  }

  &__main {
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 10000 1 0%;
    min-width: 0;
    max-width: 100%;
  }

  &__main > * {
    max-width: 100%;
    line-height: 1.2em;
  }

  &__empty {
    display: flex;
    padding: 2px 16px;
    min-height: 32px;

    .cal-widget__caption {
      flex: 1;
      padding: 16px 0;
      text-align: center;
    }
  }

  // Quasar's caption label (light-theme grey, as before)
  &__caption {
    font-size: 0.75rem;
    line-height: 1.2em;
    letter-spacing: 0.03333em;
    color: rgba(0, 0, 0, 0.54);
  }

  &__color-bar {
    width: 4px;
    align-self: stretch;
    border-radius: 2px;
    margin: 6px 10px 6px 8px;
    flex-shrink: 0;
  }

  &__event-title {
    font-size: 0.875rem;
    color: #fff;
  }

  &__event-time {
    margin-top: 4px;
    font-size: 0.72rem;
    letter-spacing: 0.03333em;
    opacity: 0.6;
    color: #fff;
  }

  &__cal-name {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    flex: 0 1 auto;
    padding-left: 16px;
    color: #757575;
    line-height: 1.5;
    font-size: 0.7rem;
    opacity: 0.45;
    text-transform: capitalize;
    max-width: 80px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
