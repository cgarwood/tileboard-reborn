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

/** A more-info view registered by a module resource. */
export interface CustomMoreInfoView {
  component: Component;
  /** Show the dialog wider, like the media player view. */
  wide: boolean;
}

// More-info views and screensaver slides registered at runtime, by name. A view can also be the
// default for some entity domains, which takes precedence over the built-in view for them.
const customMoreInfo = shallowReactive(new Map<string, CustomMoreInfoView>());
const customMoreInfoDomains = shallowReactive(new Map<string, string>());
const customSlides = shallowReactive(new Map<string, Component>());

export function setCustomMoreInfo(
  name: string,
  view: CustomMoreInfoView,
  domains: readonly string[],
): void {
  customMoreInfo.set(name, view);
  for (const domain of domains) customMoreInfoDomains.set(domain, name);
}

export function getCustomMoreInfo(name: string): CustomMoreInfoView | undefined {
  return customMoreInfo.get(name);
}

/** The name of the custom view registered for an entity domain, if any. */
export function getCustomMoreInfoForDomain(domain: string): string | undefined {
  return customMoreInfoDomains.get(domain);
}

export function setCustomSlide(name: string, component: Component): void {
  customSlides.set(name, component);
}

export function getCustomSlide(name: string): Component | undefined {
  return customSlides.get(name);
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
