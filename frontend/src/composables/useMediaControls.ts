import { computed } from 'vue';
import type { MediaPlayer } from './useMediaPlayer';
import { MediaPlayerFeature as F } from '../utils/mediaPlayer';
import { useIssuesStore } from '../stores/issues';

export const MEDIA_CONTROL_NAMES = [
  'power',
  'previous',
  'rewind',
  'play_pause',
  'stop',
  'fast_forward',
  'next',
  'volume_down',
  'volume_up',
  'mute',
  'shuffle',
  'repeat',
] as const;

export type MediaControlName = (typeof MEDIA_CONTROL_NAMES)[number];

export const DEFAULT_MEDIA_CONTROLS: MediaControlName[] = [
  'power',
  'previous',
  'play_pause',
  'next',
];

export function isMediaControlName(name: unknown): name is MediaControlName {
  return (MEDIA_CONTROL_NAMES as readonly unknown[]).includes(name);
}

/**
 * A configured `controls` list: the defaults when unset, and only the known names otherwise.
 * Anything else is reported to Issues as a config warning naming `source` (e.g. "media_player
 * widget"). Safe to call from a computed: reports are deduped.
 */
export function parseMediaControls(raw: unknown, source: string): MediaControlName[] {
  if (raw === undefined) return DEFAULT_MEDIA_CONTROLS;
  if (!Array.isArray(raw)) {
    useIssuesStore().report('config', `${source}: \`controls\` must be a list`, {
      level: 'warning',
    });
    return DEFAULT_MEDIA_CONTROLS;
  }
  const unknown = raw.filter((n) => !isMediaControlName(n));
  if (unknown.length) {
    useIssuesStore().report(
      'config',
      `${source}: unknown controls ${unknown.map((n) => `\`${String(n)}\``).join(', ')}`,
      { level: 'warning' },
    );
  }
  return raw.filter(isMediaControlName);
}

export interface MediaControlButton {
  name: MediaControlName;
  icon: string;
  label: string;
  /** Shown highlighted: shuffle/repeat on, muted, power on. */
  active: boolean;
  run: () => void;
}

/** MDI has numbered rewind/fast-forward icons for these steps. */
const NUMBERED_SEEK_ICONS = new Set([5, 10, 15, 30, 45, 60]);

/**
 * Buttons for a list of control names. Controls the entity doesn't support are left out, and a
 * player that's off only gets its power button.
 */
export function useMediaControls(
  player: MediaPlayer,
  names: () => readonly MediaControlName[],
  options: { seekStep: () => number; position: () => number | null; canSeek: () => boolean },
) {
  function button(name: MediaControlName): MediaControlButton | null {
    const p = player;
    const sup = p.supports;
    switch (name) {
      case 'power':
        if (!sup(F.TURN_ON) && !sup(F.TURN_OFF)) return null;
        return {
          name,
          icon: 'mdi-power',
          label: p.isOff.value ? 'Turn on' : 'Turn off',
          active: !p.isOff.value,
          run: p.togglePower,
        };
      case 'previous':
        if (!sup(F.PREVIOUS_TRACK)) return null;
        return {
          name,
          icon: 'mdi-skip-previous',
          label: 'Previous',
          active: false,
          run: p.previous,
        };
      case 'next':
        if (!sup(F.NEXT_TRACK)) return null;
        return { name, icon: 'mdi-skip-next', label: 'Next', active: false, run: p.next };
      case 'play_pause': {
        if (!sup(F.PAUSE) && !sup(F.PLAY)) return null;
        const playing = p.isPlaying.value;
        // Live streams that can't pause can only stop
        const pauseIcon = sup(F.PAUSE) ? 'mdi-pause' : 'mdi-stop';
        return {
          name,
          icon: playing ? pauseIcon : 'mdi-play',
          label: playing ? 'Pause' : 'Play',
          active: false,
          run: p.playPause,
        };
      }
      case 'stop':
        if (!sup(F.STOP)) return null;
        return { name, icon: 'mdi-stop', label: 'Stop', active: false, run: p.stop };
      case 'rewind':
      case 'fast_forward': {
        if (!options.canSeek()) return null;
        const step = options.seekStep();
        const base = name === 'rewind' ? 'mdi-rewind' : 'mdi-fast-forward';
        return {
          name,
          icon: NUMBERED_SEEK_ICONS.has(step) ? `${base}-${step}` : base,
          label: name === 'rewind' ? `Back ${step}s` : `Forward ${step}s`,
          active: false,
          run: () => {
            const pos = options.position();
            if (pos != null) p.seek(pos + (name === 'rewind' ? -step : step));
          },
        };
      }
      case 'volume_down':
      case 'volume_up':
        if (!sup(F.VOLUME_STEP) && !sup(F.VOLUME_SET)) return null;
        return name === 'volume_up'
          ? { name, icon: 'mdi-volume-plus', label: 'Volume up', active: false, run: p.volumeUp }
          : {
              name,
              icon: 'mdi-volume-minus',
              label: 'Volume down',
              active: false,
              run: p.volumeDown,
            };
      case 'mute':
        if (!sup(F.VOLUME_MUTE)) return null;
        return {
          name,
          icon: p.muted.value ? 'mdi-volume-off' : 'mdi-volume-high',
          label: p.muted.value ? 'Unmute' : 'Mute',
          active: p.muted.value,
          run: p.toggleMute,
        };
      case 'shuffle':
        if (!sup(F.SHUFFLE_SET)) return null;
        return {
          name,
          icon: p.shuffle.value ? 'mdi-shuffle' : 'mdi-shuffle-disabled',
          label: 'Shuffle',
          active: p.shuffle.value,
          run: p.toggleShuffle,
        };
      case 'repeat': {
        if (!sup(F.REPEAT_SET)) return null;
        const r = p.repeat.value;
        return {
          name,
          icon: r === 'one' ? 'mdi-repeat-once' : r === 'all' ? 'mdi-repeat' : 'mdi-repeat-off',
          label: 'Repeat',
          active: r !== 'off',
          run: p.cycleRepeat,
        };
      }
    }
  }

  return computed<MediaControlButton[]>(() => {
    if (!player.entity.value) return [];
    const wanted = player.isOff.value ? names().filter((n) => n === 'power') : names();
    return wanted.map(button).filter((b): b is MediaControlButton => b !== null);
  });
}
