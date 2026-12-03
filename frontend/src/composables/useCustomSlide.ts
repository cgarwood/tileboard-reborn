import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { escapeHtml } from '../utils/escapeHtml';
import { makeResolveCtx, resolveWidgetProp } from '../utils/resolveWidgetProp';
import { evaluateVisibility } from './useVisibility';
import { useIssuesStore } from '../stores/issues';
import { getCustomSlide, waitingForModules } from '../utils/widgetRegistry';
import type { CustomSlideConfig } from '../types/screensaver';

const UNAVAILABLE = new Set(['unavailable', 'unknown']);

export interface CustomSlideContent {
  header?: string;
  icon?: string;
  title?: string;
  text?: string;
  footer?: string;
  /** Author's markup with `{{ }}` results escaped. Replaces the built-in layout when set. */
  html?: string;
  /** A slide type registered by a module resource, which draws the slide itself. */
  type?: string;
}

/**
 * Resolved content of a screensaver `custom_slides` entry, or null when the slide should be left
 * out: its visibility conditions fail, its entity is unavailable, it has nothing to show, or its
 * `type` isn't registered (yet: it's added once a module resource registers it).
 */
export function useCustomSlide(
  getConfig: () => CustomSlideConfig,
): ComputedRef<CustomSlideContent | null> {
  const haStore = useHomeAssistantStore();

  return computed(() => {
    const config = getConfig();
    if (!evaluateVisibility(config.visibility, haStore.states)) return null;

    const entity = config.entity ? haStore.states[config.entity] : undefined;
    if (config.entity && (!entity || UNAVAILABLE.has(entity.state))) return null;

    if (config.type !== undefined) {
      if (getCustomSlide(config.type)) return { type: config.type };
      if (!waitingForModules.value) {
        useIssuesStore().report('config', `Unknown screensaver slide type "${config.type}"`, {
          level: 'warning',
        });
      }
      return null;
    }

    const ctx = makeResolveCtx(haStore.states, entity);
    const resolve = (value: unknown) => resolveWidgetProp(value, ctx)?.trim() || undefined;

    if (config.html !== undefined) {
      const html = resolveWidgetProp(config.html, ctx, escapeHtml)?.trim();
      return html ? { html } : null;
    }

    const content: CustomSlideContent = {
      header: resolve(config.header),
      icon: resolve(config.icon),
      title: resolve(config.title),
      text: resolve(config.text),
      footer: resolve(config.footer),
    };
    // A slide whose main content resolved to nothing (e.g. an empty sensor) isn't worth showing
    const main = config.text !== undefined ? content.text : content.title;
    return main ? content : null;
  });
}
