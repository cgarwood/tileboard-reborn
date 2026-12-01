import { computed, ref, shallowReactive, type Component } from 'vue';
import type { WidgetGrid } from '../types/widgets';

// Reactive, so grids re-layout when a custom widget registers its size after the first render
const defaults = shallowReactive(new Map<string, WidgetGrid>());

// Widget components registered at runtime by `type: module` resources. Built-in widgets are in
// components/widgetMap.ts.
const customWidgets = shallowReactive(new Map<string, Component>());

export function registerWidgetDefaults(type: string, grid: WidgetGrid): void {
  defaults.set(type, grid);
}

export function getWidgetDefaults(type: string): WidgetGrid {
  return defaults.get(type) ?? {};
}

export function setCustomWidget(type: string, component: Component): void {
  customWidgets.set(type, component);
}

export function getCustomWidget(type: string): Component | undefined {
  return customWidgets.get(type);
}

// How long a module resource may hold back unknown widget types before they show the error
// placeholder. A module that finishes later still registers; its widgets then replace the error.
const MODULE_WAIT_MS = 10_000;

const pendingModules = ref(0);

/** True while a module resource is still loading, so unknown widget types may yet be registered. */
export const waitingForModules = computed(() => pendingModules.value > 0);

export function trackModuleLoad(load: Promise<unknown>): void {
  pendingModules.value++;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    pendingModules.value--;
  };
  const timer = setTimeout(finish, MODULE_WAIT_MS);
  load.then(finish, finish);
}
