import type { HassEntity } from 'home-assistant-js-websocket';

/** The color modes that include brightness, as HA's frontend counts them. */
const BRIGHTNESS_MODES = new Set([
  'brightness',
  'color_temp',
  'hs',
  'xy',
  'rgb',
  'rgbw',
  'rgbww',
  'white',
]);

export function lightSupportsBrightness(entity: HassEntity | null | undefined): boolean {
  const modes = entity?.attributes.supported_color_modes as string[] | undefined;
  return modes?.some((m) => BRIGHTNESS_MODES.has(m)) ?? false;
}

export function lightSupportsColorTemp(entity: HassEntity | null | undefined): boolean {
  const modes = entity?.attributes.supported_color_modes as string[] | undefined;
  return modes?.includes('color_temp') ?? false;
}

/** HA's 0–255 `brightness` as a percentage, or null when it isn't reported (e.g. off). */
export function lightBrightnessPercent(entity: HassEntity | null | undefined): number | null {
  const b = entity?.attributes.brightness as number | null | undefined;
  return b != null ? Math.round((b / 255) * 100) : null;
}
