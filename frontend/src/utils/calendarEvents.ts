import type { HassEntities } from 'home-assistant-js-websocket';
import type { CalendarEntry, CalendarEvent } from '../types/calendar';

const DEFAULT_CALENDAR_COLORS = [
  '#e53935',
  '#1e88e5',
  '#43a047',
  '#fb8c00',
  '#8e24aa',
  '#00acc1',
  '#f4511e',
  '#0b8043',
];

/** The colour for the `index`th configured calendar: its `color`, the entity's, or a default. */
export function calendarColor(entry: CalendarEntry, index: number, states: HassEntities): string {
  const entityColor = states[entry.entity]?.attributes.color as string | undefined;
  return (
    entry.color ??
    entityColor ??
    DEFAULT_CALENDAR_COLORS[index % DEFAULT_CALENDAR_COLORS.length] ??
    '#888'
  );
}

/** The configured `name`, the entity's friendly name, or the entity id. */
export function calendarName(entry: CalendarEntry, states: HassEntities): string {
  return entry.name ?? states[entry.entity]?.attributes.friendly_name ?? entry.entity;
}

/** All-day events have date-only `start`/`end` ("2025-01-15"). */
export function isAllDay(event: CalendarEvent): boolean {
  return !event.start.includes('T');
}

/**
 * An event time as epoch ms. Date-only values are local midnight (`new Date("2025-01-15")`
 * would be UTC midnight). An all-day event's `end` is the day after its last day.
 */
export function eventTimeMs(value: string): number {
  return new Date(value.includes('T') ? value : `${value}T00:00:00`).getTime();
}

/** An event with its calendar's colour and name, and its times as epoch ms. */
export interface CalendarItem {
  /** The calendar entity, e.g. for a list key. */
  entity: string;
  event: CalendarEvent;
  color: string;
  calendarName: string;
  start: number;
  end: number;
}

/**
 * The events of every configured calendar that `include` keeps, sorted by start time. Entries
 * without an entity are skipped. Times are local for all-day events (see eventTimeMs).
 */
export function collectCalendarEvents(
  entries: readonly CalendarEntry[],
  eventsByEntity: Record<string, CalendarEvent[] | undefined>,
  states: HassEntities,
  include: (item: CalendarItem) => boolean = () => true,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  entries.forEach((entry, index) => {
    if (!entry?.entity) return;
    const color = calendarColor(entry, index, states);
    const name = calendarName(entry, states);
    for (const event of eventsByEntity[entry.entity] ?? []) {
      const start = eventTimeMs(event.start);
      if (Number.isNaN(start)) continue;
      const item: CalendarItem = {
        entity: entry.entity,
        event,
        color,
        calendarName: name,
        start,
        end: eventTimeMs(event.end),
      };
      if (include(item)) items.push(item);
    }
  });
  return items.sort((a, b) => a.start - b.start);
}
