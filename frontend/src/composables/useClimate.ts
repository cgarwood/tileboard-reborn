import { computed } from 'vue';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { stepDecimals } from '../utils/stateDisplay';
import { ClimateEntityFeature, snapToStep } from '../utils/climate';

/**
 * A climate entity's state and setpoints, and the services that change them. Setpoint changes
 * are snapped to the entity's step and clamped to its min/max. Callers wrap the actions in
 * `withUnlock` where a restriction applies.
 */
export function useClimate(entityId: () => string | null | undefined) {
  const haStore = useHomeAssistantStore();

  const entity = computed(() => {
    const id = entityId();
    return id ? (haStore.states[id] ?? null) : null;
  });
  const attrs = computed(() => entity.value?.attributes ?? {});
  const num = (key: string) => {
    const v = attrs.value[key] as unknown;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };

  const mode = computed(() => entity.value?.state ?? null);
  const action = computed(() => (attrs.value.hvac_action as string | undefined) ?? null);
  const modes = computed(() => (attrs.value.hvac_modes as string[] | undefined) ?? []);
  const fanMode = computed(() => (attrs.value.fan_mode as string | undefined) ?? null);
  const fanModes = computed(() => (attrs.value.fan_modes as string[] | undefined) ?? []);

  // HA doesn't put the unit on climate entities; some integrations add `temperature_unit`.
  /** Includes the degree sign, e.g. `°F`. */
  const unit = computed(() => (attrs.value.temperature_unit as string | undefined) ?? '°F');
  /** `target_temp_step`, or HA's default for the unit: 0.5 °C, 1 °F. */
  const step = computed(() => num('target_temp_step') ?? (unit.value === '°C' ? 0.5 : 1));
  const min = computed(() => num('min_temp') ?? undefined);
  const max = computed(() => num('max_temp') ?? undefined);

  const current = computed(() => num('current_temperature'));
  const target = computed(() => num('temperature'));
  const targetLow = computed(() => num('target_temp_low'));
  const targetHigh = computed(() => num('target_temp_high'));

  const features = computed(() => attrs.value.supported_features ?? 0);
  /** A low/high pair is set (e.g. in `heat_cool`) rather than a single target. */
  const isRangeMode = computed(
    () =>
      (features.value & ClimateEntityFeature.TARGET_TEMPERATURE_RANGE) !== 0 &&
      targetLow.value != null &&
      targetHigh.value != null,
  );
  const hasTarget = computed(() => isRangeMode.value || target.value != null);

  /** A setpoint with the step's precision (step 0.5 → "21.5"), or an em dash. */
  function formatSetpoint(value: number | null): string {
    return value != null ? value.toFixed(stepDecimals(step.value)) : '—';
  }

  const snap = (v: number) => snapToStep(v, step.value, min.value, max.value);

  function call(service: string, data: Record<string, unknown>) {
    const id = entityId();
    if (!id) return;
    void haStore.callService('climate', service, { entity_id: id, ...data });
  }

  function setHvacMode(hvacMode: string) {
    call('set_hvac_mode', { hvac_mode: hvacMode });
  }

  function setFanMode(value: string) {
    call('set_fan_mode', { fan_mode: value });
  }

  function adjustTarget(delta: number) {
    if (target.value == null) return;
    call('set_temperature', { temperature: snap(target.value + delta) });
  }

  /** Moves one end of the range; the low end never passes the high end, nor the other way. */
  function adjustRange(end: 'low' | 'high', delta: number) {
    const low = targetLow.value;
    const high = targetHigh.value;
    if (low == null || high == null) return;
    const next =
      end === 'low'
        ? { target_temp_low: Math.min(snap(low + delta), high), target_temp_high: high }
        : { target_temp_low: low, target_temp_high: Math.max(snap(high + delta), low) };
    call('set_temperature', next);
  }

  return {
    entity,
    mode,
    action,
    modes,
    fanMode,
    fanModes,
    unit,
    step,
    current,
    target,
    targetLow,
    targetHigh,
    isRangeMode,
    hasTarget,
    formatSetpoint,
    setHvacMode,
    setFanMode,
    adjustTarget,
    adjustRange,
  };
}
