import { effectScope, onScopeDispose, readonly, shallowRef, watch } from 'vue';
import { useDocumentVisible } from './useDocumentVisible';

// Shared across all callers: one timer for the whole app, aligned to the second so every
// subscriber updates in the same tick. It only runs while something subscribes and the page is
// visible.
const now = shallowRef(Date.now());
const readonlyNow = readonly(now);
let subscribers = 0;
let timerId: ReturnType<typeof setTimeout> | null = null;
let visible: Readonly<{ value: boolean }> | null = null;

function tick() {
  now.value = Date.now();
  timerId = setTimeout(tick, 1000 - (now.value % 1000) + 20);
}

function sync() {
  const run = subscribers > 0 && visible!.value;
  if (run && timerId === null) {
    tick(); // starting (or resuming) updates `now` straight away
  } else if (!run && timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }
}

/**
 * Reactive current time (ms), updated once a second while `enabled()` is true for at least one
 * caller and the page is visible. Use it for anything that changes every second (media positions,
 * countdowns) instead of a timer per component, and pass `enabled` so it stops ticking for a
 * component that isn't showing it.
 *
 * Only read the returned ref while enabled: a component that reads it while disabled still
 * re-renders whenever another subscriber keeps the clock running.
 */
export function useSecondClock(enabled: () => boolean = () => true) {
  if (!visible) {
    visible = useDocumentVisible();
    // Detached, so it outlives the component that happened to call first.
    effectScope(true).run(() => watch(visible!, sync));
  }

  let subscribed = false;
  function set(on: boolean) {
    if (on === subscribed) return;
    subscribed = on;
    subscribers += on ? 1 : -1;
    sync();
  }
  watch(enabled, set, { immediate: true });
  onScopeDispose(() => set(false));

  return readonlyNow;
}
