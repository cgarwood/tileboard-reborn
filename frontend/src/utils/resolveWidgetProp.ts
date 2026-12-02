import type { HassEntities } from 'home-assistant-js-websocket';
import { useMinuteClock } from '../composables/useMinuteClock';
import { describeError, useIssuesStore } from '../stores/issues';

export interface PropResolveContext {
  state: string | null;
  attributes: Record<string, unknown>;
  entity: (id: string) => { state: string | null; attributes: Record<string, unknown> };
  states: HassEntities;
}

/** What `entity(id)` gives for an entity that doesn't exist, so templates can read `.state` safely. */
const NULL_ENTITY = { state: null, attributes: {} };

/**
 * A template context: `state` and `attributes` from `entity` (null and `{}` without one), and
 * `entity(id)`/`states` looking up the rest. Pass `haStore.states` so templates track it.
 */
export function makeResolveCtx(
  states: HassEntities,
  entity?: { state?: string | null; attributes?: Record<string, unknown> } | null,
): PropResolveContext {
  return {
    state: entity?.state ?? null,
    attributes: entity?.attributes ?? {},
    entity: (id) => states[id] ?? NULL_ENTITY,
    states,
  };
}

type TemplateFn = (
  state: PropResolveContext['state'],
  attributes: PropResolveContext['attributes'],
  entity: PropResolveContext['entity'],
  states: PropResolveContext['states'],
) => unknown;

// Literal text, a compiled {{ expr }}, or null for an expression that failed to compile
type Segment = string | { expr: string; fn: TemplateFn | null };

interface ParsedTemplate {
  segments: Segment[];
  // Reads the current time, so it must re-evaluate as the clock advances, not just on state changes
  usesTime: boolean;
}

// Parsed templates keyed by source. Templates come from the dashboard config, so this stays small.
const templateCache = new Map<string, ParsedTemplate>();

/** True if an expression likely depends on the current time (Date, Intl.DateTimeFormat, ...). */
export function usesTime(expr: string): boolean {
  return /\bDate/.test(expr);
}

/** Logs a template that failed to compile or run, and lists it in the Issues dialog. */
export function reportTemplateError(expr: string, error: unknown): void {
  console.error('[template] Error in expression:', expr, error);
  useIssuesStore().report('template', `Template error: ${describeError(error)}`, {
    detail: `{{ ${expr} }}`,
  });
}

function compile(expr: string): TemplateFn | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    return new Function(
      'state',
      'attributes',
      'entity',
      'states',
      `return (${expr})`,
    ) as TemplateFn;
  } catch (e) {
    reportTemplateError(expr, e);
    return null;
  }
}

function parseTemplate(template: string): ParsedTemplate {
  let parsed = templateCache.get(template);
  if (parsed) return parsed;

  const segments: Segment[] = [];
  const re = /\{\{([\s\S]*?)\}\}/g;
  let last = 0;
  for (let m = re.exec(template); m; m = re.exec(template)) {
    if (m.index > last) segments.push(template.slice(last, m.index));
    const expr = m[1]!.trim();
    segments.push({ expr, fn: compile(expr) });
    last = re.lastIndex;
  }
  if (last < template.length) segments.push(template.slice(last));

  parsed = {
    segments,
    usesTime: segments.some((s) => typeof s !== 'string' && usesTime(s.expr)),
  };
  templateCache.set(template, parsed);
  return parsed;
}

/**
 * Resolve a config value against an entity. `formatValue` is applied to each `{{ expr }}` result
 * (not to literal text), e.g. to HTML-escape entity data interpolated into config-authored markup.
 */
export function resolveWidgetProp(
  value: unknown,
  ctx: PropResolveContext,
  formatValue?: (value: string) => string,
): string | undefined {
  if (value == null) return undefined;

  // State map: { on: 'green', off: 'red', default: 'grey' }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const map = value as Record<string, string>;
    return ctx.state != null ? (map[ctx.state] ?? map['default']) : map['default'];
  }

  if (typeof value !== 'string') return undefined;

  // Static string — no template syntax
  if (!value.includes('{{')) return value;

  // Interpolation: replace each {{ expr }} block with its evaluated result
  const parsed = parseTemplate(value);
  // Reading the clock makes the calling computed depend on it, so it refreshes each minute
  if (parsed.usesTime) void useMinuteClock().value;

  let out = '';
  for (const seg of parsed.segments) {
    if (typeof seg === 'string') {
      out += seg;
      continue;
    }
    if (!seg.fn) continue;
    try {
      const result = seg.fn(ctx.state, ctx.attributes, ctx.entity, ctx.states);
      if (result == null || typeof result === 'object' || typeof result === 'function') continue;
      const str = String(result); //eslint-disable-line @typescript-eslint/no-base-to-string
      out += formatValue ? formatValue(str) : str;
    } catch (e) {
      reportTemplateError(seg.expr, e);
    }
  }
  return out;
}
