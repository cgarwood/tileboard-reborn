import type { ResourceConfig, ResourceType } from '../types/config';
import { describeError, useIssuesStore, type IssueLevel } from '../stores/issues';
import { trackModuleLoad } from './widgetRegistry';

function warn(message: string, level: IssueLevel = 'warning') {
  console.warn(`[Resources] ${message}`);
  useIssuesStore().report('resource', message, { level });
}

const ATTR = 'data-tileboard-resource';

type Resolved = { key: string; href: string; type: ResourceType };

// Elements this module injected, keyed by `${type} ${href}`
const injected = new Map<string, HTMLElement>();

// Module URLs imported so far. A module can't be unloaded, so removing one from the config only
// takes effect after a page reload.
const importedModules = new Set<string>();
// Modules run one after another, in config order, so one can rely on what an earlier one set up
let moduleChain: Promise<void> = Promise.resolve();

function inferType(url: URL): ResourceType | undefined {
  const path = url.pathname.toLowerCase();
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.js') || path.endsWith('.mjs')) return 'module';
  return undefined;
}

function resolve(entry: unknown, base: string): Resolved | null {
  const config = entry as Partial<ResourceConfig> | null;
  if (!config || typeof config.url !== 'string' || !config.url) {
    warn('Ignoring a resource entry without a url');
    return null;
  }
  let url: URL;
  try {
    // Relative URLs are relative to the config's server, not the page: the dashboard is
    // often served from a different origin than the tileboard server.
    url = new URL(config.url, base);
  } catch {
    warn(`Invalid resource url "${config.url}"`);
    return null;
  }
  const type = config.type ?? inferType(url);
  if (type !== 'css' && type !== 'module') {
    warn(`Can't determine the type of resource "${config.url}"; set type: css or type: module`);
    return null;
  }
  return { key: `${type} ${url.href}`, href: url.href, type };
}

async function importModule(href: string): Promise<void> {
  try {
    // Installed before the first module runs, so modules can use it at the top level
    const { installTileboardApi } = await import('./customWidgetApi');
    installTileboardApi();
    await import(/* @vite-ignore */ href);
  } catch (e) {
    console.error(`[Resources] Failed to load module ${href}`, e);
    warn(`Failed to load module ${href}: ${describeError(e)}`, 'error');
  }
}

function loadModule(href: string): void {
  if (importedModules.has(href)) return;
  importedModules.add(href);
  moduleChain = moduleChain.then(() => importModule(href));
  // Tracked synchronously, before the dashboard renders, so widget types the module will
  // register show a placeholder rather than the invalid-type error
  trackModuleLoad(moduleChain);
}

function createElement(resource: Resolved): HTMLElement {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = resource.href;
  link.setAttribute(ATTR, resource.key);
  link.addEventListener('error', () => warn(`Failed to load stylesheet ${resource.href}`));
  return link;
}

/**
 * Syncs the injected stylesheets with the config's `resources` list. Stylesheets still listed are
 * left in place (no reload or flash of unstyled content), stale ones are removed, and new ones
 * are added at the end of <head> so they override the app's own styles. New modules are imported;
 * removed ones stay loaded until the page reloads.
 */
export function applyResources(resources: unknown, configUrl: string | null): void {
  const base = new URL(configUrl ?? '', window.location.href).href;
  const wanted = (Array.isArray(resources) ? resources : [])
    .map((entry) => resolve(entry, base))
    .filter((r): r is Resolved => r !== null);
  const wantedKeys = new Set(wanted.map((r) => r.key));

  for (const resource of wanted) {
    if (resource.type === 'module') loadModule(resource.href);
  }
  const wantedModules = new Set(wanted.filter((r) => r.type === 'module').map((r) => r.href));
  for (const href of importedModules) {
    if (!wantedModules.has(href)) {
      console.info(`[Resources] ${href} was removed but stays loaded until the page reloads`);
    }
  }

  for (const [key, el] of injected) {
    if (!wantedKeys.has(key)) {
      el.remove();
      injected.delete(key);
    }
  }

  // Walk backwards so each new element can be inserted before the next one in config order
  let next: HTMLElement | null = null;
  for (let i = wanted.length - 1; i >= 0; i--) {
    const resource = wanted[i]!;
    if (resource.type !== 'css') continue;
    let el = injected.get(resource.key) ?? null;
    if (!el) {
      el = createElement(resource);
      if (next) next.before(el);
      else document.head.appendChild(el);
      injected.set(resource.key, el);
    }
    next = el;
  }
}
