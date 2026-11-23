import type { HassEntities } from 'home-assistant-js-websocket';
import type { CalendarEntry, CalendarEvent } from '../types/calendar';

const DEFAULT_CALENDAR_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1'];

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
