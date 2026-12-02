import { computed, onScopeDispose, ref, watchEffect } from 'vue';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { useDocumentVisible } from './useDocumentVisible';
import { getEntityIcon } from '../utils/haIcons';
import {
  MediaPlayerFeature,
  isMediaActive,
  isMediaOff,
  mediaArtworkUrl,
  supportsFeature,
} from '../utils/mediaPlayer';

export type RepeatMode = 'off' | 'all' | 'one';

/**
 * A media_player entity's state and commands, shared by the media widget, its more-info view and
 * the now-playing slide. Commands go through `callService`, so failures are reported, not thrown.
 */
export function useMediaPlayer(entityId: () => string | null | undefined) {
  const haStore = useHomeAssistantStore();

  const entity = computed(() => {
    const id = entityId();
    return id ? (haStore.states[id] ?? null) : null;
  });
  const attrs = computed(() => (entity.value?.attributes ?? {}) as Record<string, unknown>);
  const state = computed(() => entity.value?.state ?? null);

  const isOff = computed(() => isMediaOff(state.value));
  const isActive = computed(() => isMediaActive(state.value));
  const isPlaying = computed(() => state.value === 'playing');

  function supports(feature: number): boolean {
    return supportsFeature(entity.value, feature);
  }

  const str = (key: string) => {
    const v = attrs.value[key];
    return typeof v === 'string' && v !== '' ? v : null;
  };

  const mediaTitle = computed(() => str('media_title'));
  const mediaArtist = computed(() => str('media_artist') ?? str('media_album_artist'));
  const mediaAlbum = computed(() => str('media_album_name'));
  /** TV shows: "Series · S1E4". */
  const mediaSeries = computed(() => str('media_series_title'));
  const appName = computed(() => str('app_name'));
  const source = computed(() => str('source'));
  const sourceList = computed(() => (attrs.value.source_list as string[] | undefined) ?? []);
  const soundMode = computed(() => str('sound_mode'));
  const soundModeList = computed(() => (attrs.value.sound_mode_list as string[] | undefined) ?? []);
  const friendlyName = computed(() => str('friendly_name') ?? entityId() ?? '');

  const artwork = computed(() => mediaArtworkUrl(entity.value, haStore.hassUrl));
  /** The entity's own `icon`, or the default for its device class. For when there's no artwork. */
  const icon = computed(() => str('icon') ?? getEntityIcon(entity.value));

  const volume = computed(() => {
    const v = attrs.value.volume_level;
    return typeof v === 'number' ? v : null;
  });
  const muted = computed(() => attrs.value.is_volume_muted === true);
  const shuffle = computed(() => attrs.value.shuffle === true);
  const repeat = computed<RepeatMode>(() => {
    const r = attrs.value.repeat;
    return r === 'all' || r === 'one' ? r : 'off';
  });

  // --- Commands ---

  function call(service: string, data: Record<string, unknown> = {}) {
    const id = entityId();
    if (!id) return;
    void haStore.callService('media_player', service, { entity_id: id, ...data });
  }

  const commands = {
    togglePower: () => call(isOff.value ? 'turn_on' : 'turn_off'),
    playPause: () => call('media_play_pause'),
    play: () => call('media_play'),
    pause: () => call('media_pause'),
    stop: () => call('media_stop'),
    next: () => call('media_next_track'),
    previous: () => call('media_previous_track'),
    seek: (seconds: number) => call('media_seek', { seek_position: Math.max(0, seconds) }),
    volumeUp: () => call('volume_up'),
    volumeDown: () => call('volume_down'),
    setVolume: (level: number) =>
      call('volume_set', { volume_level: Math.min(1, Math.max(0, level)) }),
    toggleMute: () => call('volume_mute', { is_volume_muted: !muted.value }),
    toggleShuffle: () => call('shuffle_set', { shuffle: !shuffle.value }),
    cycleRepeat: () => {
      const next: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' };
      call('repeat_set', { repeat: next[repeat.value] });
    },
    selectSource: (name: string) => call('select_source', { source: name }),
    selectSoundMode: (name: string) => call('select_sound_mode', { sound_mode: name }),
  };

  return {
    entity,
    attrs,
    state,
    isOff,
    isActive,
    isPlaying,
    supports,
    mediaTitle,
    mediaArtist,
    mediaAlbum,
    mediaSeries,
    appName,
    source,
    sourceList,
    soundMode,
    soundModeList,
    friendlyName,
    artwork,
    icon,
    volume,
    muted,
    shuffle,
    repeat,
    call,
    ...commands,
  };
}

export type MediaPlayer = ReturnType<typeof useMediaPlayer>;

/**
 * The current item's position and duration in seconds. HA only reports the position when it
 * changes state, stamped with `media_position_updated_at`, so while playing it's extrapolated from
 * that, ticking once a second (and not at all while the screen is off).
 */
export function useMediaPosition(player: MediaPlayer) {
  const visible = useDocumentVisible();
  const now = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | null = null;

  const duration = computed(() => {
    const d = player.attrs.value.media_duration;
    return typeof d === 'number' && d > 0 ? d : null;
  });

  const ticking = computed(() => player.isPlaying.value && duration.value != null && visible.value);

  watchEffect(() => {
    if (ticking.value && !timer) {
      now.value = Date.now();
      timer = setInterval(() => (now.value = Date.now()), 1000);
    } else if (!ticking.value && timer) {
      clearInterval(timer);
      timer = null;
    }
  });
  onScopeDispose(() => {
    if (timer) clearInterval(timer);
  });

  const position = computed(() => {
    const a = player.attrs.value;
    const base = typeof a.media_position === 'number' ? a.media_position : null;
    if (base == null || duration.value == null) return null;
    let pos = base;
    if (player.isPlaying.value && typeof a.media_position_updated_at === 'string') {
      const updated = Date.parse(a.media_position_updated_at);
      if (!Number.isNaN(updated)) pos += Math.max(0, now.value - updated) / 1000;
    }
    return Math.min(pos, duration.value);
  });

  /** 0–1, or null when the item has no known length (radio, live TV). */
  const progress = computed(() =>
    position.value != null && duration.value ? position.value / duration.value : null,
  );

  const canSeek = computed(
    () => duration.value != null && player.supports(MediaPlayerFeature.SEEK),
  );

  return { position, duration, progress, canSeek };
}
