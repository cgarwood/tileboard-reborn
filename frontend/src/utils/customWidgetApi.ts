// The `window.tileboard` API that `type: module` resources use to add widget types. Loaded
// lazily by utils/resources.ts, only when the config lists a module, and installed before the
// first module runs.
import * as Vue from 'vue';
import { markRaw, type Component } from 'vue';
import { QBtn, QCardSection, QIcon, QSlider, QSpinner, QToggle } from 'quasar';
import BaseWidget from '../components/BaseWidget.vue';
import { WIDGET_MAP } from '../components/widgetMap';
import { useWidget } from '../composables/useWidget';
import { useActionExecutor } from '../composables/useActionExecutor';
import { useMinuteClock } from '../composables/useMinuteClock';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { useMoreInfoStore } from '../stores/more-info';
import { useIssuesStore } from '../stores/issues';
import { resolveWidgetProp } from './resolveWidgetProp';
import { formatEntityState } from './stateDisplay';
import { registerWidgetDefaults, setCustomWidget } from './widgetRegistry';
import type { WidgetGrid } from '../types/widgets';

/** Bumped when something is removed or changes incompatibly. Additions don't bump it. */
export const TILEBOARD_API_VERSION = 1;

const TYPE_PATTERN = /^[a-z][a-z0-9_-]*$/;

function warn(message: string) {
  console.warn(`[Custom widgets] ${message}`);
  useIssuesStore().report('resource', message, { level: 'warning' });
}

function isSpan(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Adds a widget type. Returns false (and lists a warning in Issues) when it isn't added: an
 * invalid type name, a built-in type, or something that isn't a component. Registering a custom
 * type again replaces it.
 */
function registerWidget(type: string, component: Component, grid?: WidgetGrid): boolean {
  if (typeof type !== 'string' || !TYPE_PATTERN.test(type)) {
    warn(
      `Can't register widget type "${String(type)}": use lowercase letters, digits, _ and -, starting with a letter`,
    );
    return false;
  }
  if (type in WIDGET_MAP) {
    warn(`Can't register widget type "${type}": it's a built-in type`);
    return false;
  }
  if (!component || (typeof component !== 'object' && typeof component !== 'function')) {
    warn(`Can't register widget type "${type}": it isn't a Vue component`);
    return false;
  }
  if (grid) {
    registerWidgetDefaults(type, {
      ...(isSpan(grid.width) ? { width: grid.width } : {}),
      ...(isSpan(grid.height) ? { height: grid.height } : {}),
    });
  }
  setCustomWidget(type, markRaw(component));
  return true;
}

function createApi() {
  return Object.freeze({
    apiVersion: TILEBOARD_API_VERSION,
    registerWidget,
    /** The app's own Vue, so modules don't bundle a second copy. */
    vue: Vue,
    components: Object.freeze({
      BaseWidget,
      QBtn,
      QCardSection,
      QIcon,
      QSlider,
      QSpinner,
      QToggle,
    }),
    useWidget,
    useActionExecutor,
    useMinuteClock,
    useHomeAssistantStore,
    useMoreInfoStore,
    resolveWidgetProp,
    formatEntityState,
  });
}

export type TileboardApi = ReturnType<typeof createApi>;

declare global {
  interface Window {
    tileboard?: TileboardApi;
  }
}

export function installTileboardApi(): void {
  window.tileboard ??= createApi();
}
