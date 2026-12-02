<template>
  <div
    v-if="track"
    class="screensaver-now-playing"
    :class="{ 'screensaver-now-playing--compact': mode === 'compact' }"
  >
    <template v-if="showArtwork">
      <img
        v-if="artwork"
        :src="artwork"
        class="screensaver-now-playing__art"
        alt=""
        @error="onArtworkError"
      />
      <div v-else class="screensaver-now-playing__art screensaver-now-playing__art--placeholder">
        <q-icon :name="track.icon" />
      </div>
    </template>
    <div class="screensaver-now-playing__info">
      <div class="screensaver-now-playing__title">
        <q-icon v-if="!track.playing" name="mdi-pause" class="screensaver-now-playing__paused" />{{
          track.title
        }}
      </div>
      <div v-if="track.subtitle" class="screensaver-now-playing__subtitle">
        {{ track.subtitle }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useSendspinStore } from '../../stores/sendspin';
import { useMediaPlayer } from '../../composables/useMediaPlayer';
import { useImageFallback } from '../../composables/useImageFallback';
import { joinMediaText } from '../../utils/mediaPlayer';
import { useConfigStore } from '../../stores/config';
import { useIssuesStore } from '../../stores/issues';
import type { NowPlayingOverlayConfig, OverlayMode } from '../../types/screensaver';

// Compact is a single line with small artwork.
const props = defineProps<{ config: NowPlayingOverlayConfig; mode: OverlayMode }>();

const sendspinStore = useSendspinStore();
const configStore = useConfigStore();

// Without an entity it follows this tablet's Sendspin player, which needs `sendspin` configured.
if (!props.config.entity && !configStore.config?.sendspin) {
  useIssuesStore().report(
    'config',
    'The now_playing screensaver overlay needs an `entity`, or `sendspin` to be configured',
    { level: 'warning' },
  );
}

interface Track {
  title: string;
  subtitle: string;
  artwork: string | null;
  icon: string;
  playing: boolean;
}

const showPaused = computed(() => props.config.paused === true);
const showArtwork = computed(() => props.config.artwork !== false);

const player = useMediaPlayer(() => props.config.entity);

const entityTrack = computed<Track | null>(() => {
  if (!player.entity.value) return null;
  const playing = player.isPlaying.value;
  if (!playing && !(showPaused.value && player.state.value === 'paused')) return null;
  return {
    // Apps and TV inputs often have no title; fall back to the app, then the player's name.
    title: player.mediaTitle.value ?? player.appName.value ?? player.friendlyName.value,
    subtitle: joinMediaText(player.mediaArtist.value, player.mediaAlbum.value),
    artwork: player.artwork.value,
    icon: 'mdi-music',
    playing,
  };
});

const sendspinTrack = computed<Track | null>(() => {
  const meta = sendspinStore.metadata;
  if (!meta?.title) return null;
  const playing = sendspinStore.isPlaying;
  if (!playing && !showPaused.value) return null;
  return {
    title: meta.title,
    subtitle: joinMediaText(meta.artist, meta.album),
    artwork: meta.artwork_url ?? null,
    icon: 'mdi-music',
    playing,
  };
});

const track = computed(() => (props.config.entity ? entityTrack.value : sendspinTrack.value));

// A broken image falls back to the icon until the artwork changes.
const { src: artwork, onError: onArtworkError } = useImageFallback(() => track.value?.artwork);
</script>

<style lang="scss" scoped>
.screensaver-now-playing {
  display: flex;
  align-items: center;
  gap: 16px;
  // Wide enough for most titles, narrow enough to stay beside a centred clock in landscape.
  max-width: min(400px, 100%);
  color: #fff;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
  pointer-events: none;
  user-select: none;

  &__art {
    width: 72px;
    height: 72px;
    flex-shrink: 0;
    border-radius: 8px;
    object-fit: cover;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.12);
      font-size: 36px;
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__title {
    font-size: 1.35rem;
    font-weight: 500;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__paused {
    margin-right: 4px;
    vertical-align: -2px;
    opacity: 0.8;
  }

  &__subtitle {
    font-size: 1rem;
    opacity: 0.8;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &--compact {
    gap: 10px;

    .screensaver-now-playing__art {
      width: 36px;
      height: 36px;
      border-radius: 4px;

      &--placeholder {
        font-size: 20px;
      }
    }

    .screensaver-now-playing__info {
      flex-direction: row;
      align-items: baseline;
      gap: 8px;
    }

    .screensaver-now-playing__title {
      font-size: 1.1rem;
      flex-shrink: 1;
    }

    .screensaver-now-playing__subtitle {
      font-size: 0.95rem;
      flex-shrink: 2;
    }
  }
}
</style>
