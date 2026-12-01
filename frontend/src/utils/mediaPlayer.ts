import type { HassEntity } from 'home-assistant-js-websocket';

/** HA's `MediaPlayerEntityFeature` bits, as reported in `supported_features`. */
export const MediaPlayerFeature = {
  PAUSE: 1,
  SEEK: 2,
  VOLUME_SET: 4,
  VOLUME_MUTE: 8,
  PREVIOUS_TRACK: 16,
  NEXT_TRACK: 32,
  TURN_ON: 128,
  TURN_OFF: 256,
  PLAY_MEDIA: 512,
  VOLUME_STEP: 1024,
  SELECT_SOURCE: 2048,
  STOP: 4096,
  CLEAR_PLAYLIST: 8192,
  PLAY: 16384,
  SHUFFLE_SET: 32768,
  SELECT_SOUND_MODE: 65536,
  BROWSE_MEDIA: 131072,
  REPEAT_SET: 262144,
  GROUPING: 524288,
} as const;

/** States in which the player is switched off or can't be reached. */
const OFF_STATES = new Set(['off', 'standby', 'unavailable', 'unknown']);

/** States in which there's a current item (playing, paused or loading). */
const ACTIVE_STATES = new Set(['playing', 'paused', 'buffering']);

export function isMediaOff(state: string | null | undefined): boolean {
  return state == null || OFF_STATES.has(state);
}

export function isMediaActive(state: string | null | undefined): boolean {
  return state != null && ACTIVE_STATES.has(state);
}

export function supportsFeature(entity: HassEntity | null | undefined, feature: number): boolean {
  const features = entity?.attributes.supported_features ?? 0;
  return (features & feature) !== 0;
}

/**
 * The entity's artwork as a URL the browser can load. HA serves `entity_picture` as a path on the
 * HA host (with its own access token), so a relative one is prefixed with HA's address.
 */
export function mediaArtworkUrl(
  entity: HassEntity | null | undefined,
  hassUrl: string | null,
): string | null {
  const picture = entity?.attributes.entity_picture;
  if (!picture) return null;
  return absoluteHassUrl(picture, hassUrl);
}

export function absoluteHassUrl(path: string, hassUrl: string | null): string {
  if (/^(https?:|data:|blob:)/.test(path) || !hassUrl) return path;
  return `${hassUrl.replace(/\/$/, '')}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** `m:ss`, or `h:mm:ss` from an hour up. */
export function formatMediaTime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Joins the non-empty strings with ` · `. */
export function joinMediaText(...parts: unknown[]): string {
  return parts.filter((p): p is string => typeof p === 'string' && p !== '').join(' · ');
}
