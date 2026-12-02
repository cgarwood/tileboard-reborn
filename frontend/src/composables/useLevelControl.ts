import { computed } from 'vue';
import { stepDecimals } from '../utils/stateDisplay';

export interface LevelControlOptions {
  value: () => number;
  step: () => number;
  min: () => number;
  max: () => number;
  /** Sends the new value. It's already clamped to [min, max] and rounded to the step's precision. */
  set: (value: number) => void;
  /** From useRestriction, so a restricted widget asks for its PIN before changing the level. */
  withUnlock: (action: () => void) => void;
  /** False disables both buttons (e.g. while a light is off). Default true. */
  enabled?: () => boolean;
}

/** The +/− logic behind LevelButtons: brightness, fan speed, number value. */
export function useLevelControl(options: LevelControlOptions) {
  const enabled = () => options.enabled?.() ?? true;
  const canIncrease = computed(() => enabled() && options.value() < options.max());
  const canDecrease = computed(() => enabled() && options.value() > options.min());

  function adjust(direction: 1 | -1) {
    options.withUnlock(() => {
      const step = options.step();
      const next = Math.max(
        options.min(),
        Math.min(options.max(), options.value() + direction * step),
      );
      // Without float error from repeated steps (71.1 + 0.1)
      options.set(Number(next.toFixed(stepDecimals(step))));
    });
  }

  return { canIncrease, canDecrease, adjust };
}
