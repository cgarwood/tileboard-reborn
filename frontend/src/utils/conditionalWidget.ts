import type { HassEntities } from 'home-assistant-js-websocket';
import { evaluateVisibility } from '../composables/useVisibility';
import type { ConditionalWidget, Widget, WidgetGrid } from '../types/widgets';

export interface ActiveConditionalCase {
  /** Stable id of the active branch, so switching cases mounts fresh child widgets. */
  key: string;
  grid?: WidgetGrid;
  widgets: Widget[];
}

/**
 * The branch of a `conditional` widget to show: the first case whose conditions pass, then
 * `default`, then nothing (the slot stays empty but keeps its size).
 */
export function resolveConditional(widget: Widget, states: HassEntities): ActiveConditionalCase {
  return conditionalCase(widget, activeCaseIndex(widget, states));
}

/** Index of the first case whose conditions pass, or -1 for `default`/nothing. */
export function activeCaseIndex(widget: Widget, states: HassEntities): number {
  const cases = (widget as ConditionalWidget).cases ?? [];
  return cases.findIndex((c) =>
    evaluateVisibility({ match: c.match ?? 'all', conditions: c.conditions ?? [] }, states),
  );
}

/**
 * The branch for a case index from activeCaseIndex(). Doesn't read any state, so a computed built
 * on the (primitive) index only re-runs when the active case actually changes.
 */
export function conditionalCase(widget: Widget, index: number): ActiveConditionalCase {
  const config = widget as ConditionalWidget;
  const match = index >= 0 ? config.cases?.[index] : undefined;
  if (match) {
    return {
      key: `case-${index}`,
      ...(match.grid ? { grid: match.grid } : {}),
      widgets: match.widgets ?? [],
    };
  }
  return { key: config.default ? 'default' : 'none', widgets: config.default ?? [] };
}
