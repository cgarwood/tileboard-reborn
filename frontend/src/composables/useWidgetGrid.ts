import { computed, type CSSProperties } from 'vue';
import type { HassEntities } from 'home-assistant-js-websocket';
import { useHomeAssistantStore } from '../stores/home-assistant';
import type { Widget, WidgetGrid } from '../types/widgets';
import { getWidgetDefaults } from '../utils/widgetRegistry';
import { resolveConditional } from '../utils/conditionalWidget';
import { evaluateVisibility } from './useVisibility';

/** Gap between grid cells, in px. Shared by sections and nested grids so cells line up. */
export const WIDGET_GRID_GAP = 8;

const DEFAULT_SPAN = 2;

/** A widget's size in grid cells. A conditional takes the active case's `grid` first. */
export function widgetSize(
  widget: Widget,
  states: HassEntities,
): { width: number; height: number } {
  const caseGrid =
    widget.type === 'conditional' ? resolveConditional(widget, states).grid : undefined;
  return sizeWithCaseGrid(widget, caseGrid);
}

/** widgetSize() for a conditional whose active case is already known (or any other widget). */
export function sizeWithCaseGrid(
  widget: Widget,
  caseGrid: WidgetGrid | undefined,
): { width: number; height: number } {
  const defaults = getWidgetDefaults(widget.type);
  return {
    width: caseGrid?.width ?? widget.grid?.width ?? defaults.width ?? DEFAULT_SPAN,
    height: caseGrid?.height ?? widget.grid?.height ?? defaults.height ?? DEFAULT_SPAN,
  };
}

/** Visible widgets of a grid, each with the style that places it. */
export function useWidgetGrid(getWidgets: () => Widget[]) {
  const haStore = useHomeAssistantStore();

  // The layout as a string ("index:width:height" per visible widget). Visibility conditions and
  // conditional widgets read entity states, so this re-runs on those entities' changes, but as a
  // primitive it only invalidates `items` (and re-renders the grid) when the layout itself changes.
  const layout = computed(() =>
    getWidgets()
      .map((widget, index) => {
        if (!evaluateVisibility(widget.visibility, haStore.states)) return null;
        const { width, height } = widgetSize(widget, haStore.states);
        return `${index}:${width}:${height}`;
      })
      .filter((entry) => entry !== null)
      .join(','),
  );

  // Keyed by position in the config (not in the filtered list) so a widget hiding doesn't shift
  // every later widget onto a different component instance.
  const items = computed(() => {
    const widgets = getWidgets();
    if (!layout.value) return [];
    return layout.value.split(',').map((entry) => {
      const [index, width, height] = entry.split(':').map(Number) as [number, number, number];
      const style: CSSProperties = { gridColumn: `span ${width}`, gridRow: `span ${height}` };
      return { widget: widgets[index]!, index, style };
    });
  });

  return { items };
}
