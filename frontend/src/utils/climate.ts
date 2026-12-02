import { stepDecimals } from './stateDisplay';

/** HA's `ClimateEntityFeature` bits, as reported in `supported_features`. */
export const ClimateEntityFeature = {
  TARGET_TEMPERATURE: 1,
  TARGET_TEMPERATURE_RANGE: 2,
  TARGET_HUMIDITY: 4,
  FAN_MODE: 8,
  PRESET_MODE: 16,
  SWING_MODE: 32,
  TURN_OFF: 128,
  TURN_ON: 256,
} as const;

/** The icons HA itself uses for each `hvac_mode`. */
const HVAC_MODE_ICONS: Record<string, string> = {
  auto: 'mdi-thermostat-auto',
  cool: 'mdi-snowflake',
  dry: 'mdi-water-percent',
  fan_only: 'mdi-fan',
  heat: 'mdi-fire',
  heat_cool: 'mdi-sun-snowflake-variant',
  off: 'mdi-power',
};

/** The icons HA itself uses for each `hvac_action`. */
const HVAC_ACTION_ICONS: Record<string, string> = {
  cooling: 'mdi-snowflake',
  defrosting: 'mdi-snowflake-melt',
  drying: 'mdi-water-percent',
  fan: 'mdi-fan',
  heating: 'mdi-fire',
  idle: 'mdi-clock-outline',
  off: 'mdi-power',
  preheating: 'mdi-heat-wave',
};

const FAN_MODE_ICONS: Record<string, string> = {
  auto: 'mdi-fan-auto',
  on: 'mdi-fan',
  low: 'mdi-fan-speed-1',
  medium: 'mdi-fan-speed-2',
  high: 'mdi-fan-speed-3',
  off: 'mdi-fan-off',
};

export function hvacModeIcon(mode: string | null | undefined): string {
  return HVAC_MODE_ICONS[mode ?? ''] ?? 'mdi-thermostat';
}

export function hvacActionIcon(action: string | null | undefined): string {
  return HVAC_ACTION_ICONS[action ?? ''] ?? 'mdi-thermostat';
}

export function fanModeIcon(mode: string | null | undefined): string {
  return FAN_MODE_ICONS[mode ?? ''] ?? 'mdi-fan';
}

/** `heat_cool` → "Heat Cool", for modes and actions that have no friendlier name. */
export function climateLabel(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * `value` snapped to a multiple of `step` and clamped to [min, max], without float noise
 * (0.1 + 0.2 stays 0.3), so repeated +/− steps land on the values HA accepts.
 */
export function snapToStep(value: number, step: number, min?: number, max?: number): number {
  let v = step > 0 ? Math.round(value / step) * step : value;
  if (min != null) v = Math.max(min, v);
  if (max != null) v = Math.min(max, v);
  return Number(v.toFixed(stepDecimals(step)));
}
