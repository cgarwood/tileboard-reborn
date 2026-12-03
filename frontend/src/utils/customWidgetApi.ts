// The `window.tileboard` API that `type: module` resources use to add widget types, more-info
// views and screensaver slides. Loaded lazily by utils/resources.ts, only when the config lists a
// module, and installed before the first module runs.
import * as Vue from 'vue';
import { markRaw, type Component } from 'vue';
import { QBtn, QCardSection, QIcon, QSlider, QSpinner, QToggle } from 'quasar';
import BaseWidget from '../components/BaseWidget.vue';
import { WIDGET_MAP } from '../components/widgetMap';
import { useWidget } from '../composables/useWidget';
import { useActionExecutor } from '../composables/useActionExecutor';
import { useMinuteClock } from '../composables/useMinuteClock';
import { useRestriction } from '../composables/useRestriction';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { useMoreInfoStore } from '../stores/more-info';
import { useIssuesStore } from '../stores/issues';
import { resolveWidgetProp } from './resolveWidgetProp';
import { formatEntityState } from './stateDisplay';
import {
  registerWidgetDefaults,
  setCustomMoreInfo,
  setCustomSlide,
  setCustomWidget,
} from './widgetRegistry';
import type { WidgetGrid } from '../types/widgets';
import { BUILT_IN_MORE_INFO_VIEWS } from '../types/more-info';

/** Bumped when something is removed or changes incompatibly. Additions don't bump it. */
export const TILEBOARD_API_VERSION = 1;

const TYPE_PATTERN = /^[a-z][a-z0-9_-]*$/;
const DOMAIN_PATTERN = /^[a-z][a-z0-9_]*$/;

function warn(message: string) {
  console.warn(`[Custom widgets] ${message}`);
  useIssuesStore().report('resource', message, { level: 'warning' });
}

/** Checks a name and component shared by every register function; warns and returns false if bad. */
function checkRegistration(what: string, name: unknown, component: unknown): name is string {
  if (typeof name !== 'string' || !TYPE_PATTERN.test(name)) {
    warn(
      `Can't register ${what} "${String(name)}": use lowercase letters, digits, _ and -, starting with a letter`,
    );
    return false;
  }
  if (!component || (typeof component !== 'object' && typeof component !== 'function')) {
    warn(`Can't register ${what} "${name}": it isn't a Vue component`);
    return false;
  }
  return true;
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
  if (!checkRegistration('widget type', type, component)) return false;
  if (type in WIDGET_MAP) {
    warn(`Can't register widget type "${type}": it's a built-in type`);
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

export interface MoreInfoOptions {
  /** Entity domains (`vacuum`, `light`, ...) that show this view by default, built-in ones too. */
  domains?: string[];
  /** Show the dialog wider, like the media player view. */
  wide?: boolean;
}

/**
 * Adds a more-info view, shown for widgets with `more_info.type: <name>` and for entities of the
 * `domains` it lists. Returns false (and lists a warning in Issues) when it isn't added. Registering
 * a name again replaces it.
 */
function registerMoreInfo(name: string, component: Component, options?: MoreInfoOptions): boolean {
  if (!checkRegistration('more-info view', name, component)) return false;
  if ((BUILT_IN_MORE_INFO_VIEWS as readonly string[]).includes(name)) {
    warn(`Can't register more-info view "${name}": it's a built-in view`);
    return false;
  }
  const domains = Array.isArray(options?.domains) ? options.domains : [];
  const badDomain = domains.find((d) => typeof d !== 'string' || !DOMAIN_PATTERN.test(d));
  if (badDomain !== undefined) {
    warn(`Can't register more-info view "${name}": "${String(badDomain)}" isn't an entity domain`);
    return false;
  }
  setCustomMoreInfo(name, { component: markRaw(component), wide: options?.wide === true }, domains);
  return true;
}

/**
 * Adds a screensaver slide type, used by `custom_slides` entries with `type: <name>`. Returns false
 * (and lists a warning in Issues) when it isn't added. Registering a name again replaces it.
 */
function registerSlide(name: string, component: Component): boolean {
  if (!checkRegistration('screensaver slide', name, component)) return false;
  setCustomSlide(name, markRaw(component));
  return true;
}

function createApi() {
  return Object.freeze({
    apiVersion: TILEBOARD_API_VERSION,
    registerWidget,
    registerMoreInfo,
    registerSlide,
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
    useRestriction,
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
