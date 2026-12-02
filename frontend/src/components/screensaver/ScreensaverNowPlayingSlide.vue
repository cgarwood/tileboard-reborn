<template>
  <div class="np-slide" :class="{ 'np-slide--active': active }">
    <div v-if="art" class="np-slide__backdrop" :style="{ backgroundImage: cssUrl(art) }" />

    <div class="np-slide__content">
      <div class="np-slide__art">
        <img v-if="art" :src="art" alt="" @error="artFailed = true" />
        <q-icon v-else :name="placeholderIcon" />
      </div>

      <div class="np-slide__main">
        <div class="np-slide__heading">
          <span>Now Playing</span>
          <span v-if="playerName" class="np-slide__heading-extra">{{ playerName }}</span>
        </div>

        <div class="np-slide__title">
          <q-icon v-if="!player.isPlaying.value" name="mdi-pause" class="np-slide__paused" />{{
            titleText
          }}
        </div>
        <div v-if="artistText" class="np-slide__artist">{{ artistText }}</div>
        <div v-if="albumText" class="np-slide__album">{{ albumText }}</div>

        <div v-if="progress != null" class="np-slide__progress">
          <div class="np-slide__bar">
            <div class="np-slide__bar-fill" :style="{ transform: `scaleX(${progress})` }" />
          </div>
          <div class="np-slide__times">
            <span>{{ formatMediaTime(position) }}</span>
            <span>{{ formatMediaTime(duration) }}</span>
          </div>
        </div>

        <div v-if="buttons.length" class="np-slide__controls">
          <q-btn
            v-for="b in buttons"
            :key="b.name"
            round
            :flat="b.name !== 'play_pause'"
            :unelevated="b.name === 'play_pause'"
            :color="b.name === 'play_pause' ? 'white' : undefined"
            :text-color="b.name === 'play_pause' ? 'black' : 'white'"
            :size="b.name === 'play_pause' ? 'lg' : 'md'"
            :icon="b.icon"
            :aria-label="b.label"
            class="np-slide__btn"
            @click.stop="b.run()"
            @pointerdown.stop
            @pointerup.stop
          />
        </div>

        <template v-if="upNext">
          <div class="np-slide__heading np-slide__heading--next">
            <span>Up Next</span>
            <span v-if="remaining" class="np-slide__heading-extra">{{ remaining }}</span>
          </div>
          <div class="np-slide__next">
            <div class="np-slide__next-art">
              <img
                v-if="upNext.image && !nextArtFailed"
                :src="upNext.image"
                alt=""
                @error="nextArtFailed = true"
              />
              <q-icon v-else name="mdi-music-note" />
            </div>
            <div class="np-slide__next-text">
              <div class="np-slide__next-title">{{ upNext.title }}</div>
              <div v-if="upNext.artist" class="np-slide__next-artist">{{ upNext.artist }}</div>
            </div>
            <div v-if="upNext.duration" class="np-slide__next-duration">
              {{ formatMediaTime(upNext.duration) }}
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMediaPlayer, useMediaPosition } from '../../composables/useMediaPlayer';
import { useMediaControls } from '../../composables/useMediaControls';
import { useMusicAssistantQueue } from '../../composables/useMusicAssistantQueue';
import { getEntityIcon } from '../../utils/haIcons';
import { formatMediaTime, joinMediaText } from '../../utils/mediaPlayer';
import type { NowPlayingSlideConfig } from '../../types/screensaver';

const props = defineProps<{
  config: NowPlayingSlideConfig;
  /** The slide on screen. Neighbours stay mounted (invisible), so only this one's buttons work. */
  active: boolean;
}>();

const player = useMediaPlayer(() => props.config.entity);
const { position, duration, progress, canSeek } = useMediaPosition(player);

const buttons = useMediaControls(
  player,
  () => (props.config.controls === false ? [] : ['previous', 'play_pause', 'next']),
  { seekStep: () => 15, position: () => position.value, canSeek: () => canSeek.value },
);

const { next: upNext, remaining } = useMusicAssistantQueue(
  () => props.config.entity,
  () => props.config.up_next !== false,
);

// --- Artwork ---

const artFailed = ref(false);
watch(player.artwork, () => (artFailed.value = false));
const art = computed(() => (artFailed.value ? null : player.artwork.value));

const nextArtFailed = ref(false);
watch(
  () => upNext.value?.image,
  () => (nextArtFailed.value = false),
);

const placeholderIcon = computed(
  () => (player.attrs.value.icon as string | undefined) ?? getEntityIcon(player.entity.value),
);

function cssUrl(url: string): string {
  return `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")`;
}

// --- Text ---

const playerName = computed(() => player.friendlyName.value);

const titleText = computed(
  () => player.mediaTitle.value ?? player.appName.value ?? player.friendlyName.value,
);

const artistText = computed(() => player.mediaArtist.value ?? player.mediaSeries.value ?? '');

const albumText = computed(() =>
  joinMediaText(player.mediaAlbum.value, player.mediaTitle.value ? player.appName.value : null),
);
</script>

<style lang="scss" scoped>
@use '../../css/screensaver' as *;

$edge: clamp(16px, 5vh, 40px);

.np-slide {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: linear-gradient(160deg, #141826 0%, #0b0d14 100%);
  color: #fff;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
  user-select: none;
  // Taps fall through to the screensaver (dismiss/swipe); only the buttons take them
  pointer-events: none;

  &__backdrop {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    filter: blur(60px) brightness(0.4) saturate(1.4);
    transform: scale(1.3);
  }

  &__content {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: clamp(16px, 4vh, 32px);
    @include clear-overlays($top: $edge, $bottom: $edge, $sides: 6vw, $corners: true);
  }

  &__art {
    flex: none;
    width: min(70vw, 42vh);
    aspect-ratio: 1;
    border-radius: 14px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.45);
    font-size: min(24vw, 16vh);
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__main {
    width: min(100%, 640px);
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  &__heading {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    opacity: 0.6;
    margin-bottom: 10px;

    // A rule after the label, like a section divider
    &::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255, 255, 255, 0.35);
    }

    &--next {
      margin-top: clamp(16px, 3.5vh, 32px);
    }
  }

  &__heading-extra {
    font-weight: 400;
    letter-spacing: 0.08em;
    text-transform: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__title {
    font-size: clamp(1.6rem, 4.5vh, 2.6rem);
    font-weight: 600;
    line-height: 1.2;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__paused {
    margin-right: 8px;
    vertical-align: -3px;
    opacity: 0.75;
  }

  &__artist {
    margin-top: 6px;
    font-size: clamp(1.1rem, 3vh, 1.5rem);
    opacity: 0.85;
  }

  &__album {
    margin-top: 2px;
    font-size: clamp(0.95rem, 2.4vh, 1.2rem);
    opacity: 0.6;
  }

  &__artist,
  &__album,
  &__next-title,
  &__next-artist {
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__progress {
    width: 100%;
    margin-top: clamp(14px, 3vh, 28px);
  }

  &__bar {
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.25);
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    background: #fff;
    transform-origin: left;
    // No transition, same as the media player widget's progress bar.
  }

  &__times {
    display: flex;
    justify-content: space-between;
    margin-top: 6px;
    font-size: 0.9rem;
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: 20px;
    margin-top: clamp(8px, 2vh, 20px);
  }

  &__btn {
    text-shadow: none;
  }

  &--active &__btn {
    pointer-events: auto;
  }

  &__next {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    text-align: left;
  }

  &__next-art {
    flex: none;
    width: 56px;
    height: 56px;
    border-radius: 6px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.1);
    font-size: 28px;
    opacity: 0.9;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__next-text {
    flex: 1;
    min-width: 0;
  }

  &__next-title {
    font-size: 1.15rem;
  }

  &__next-artist {
    font-size: 0.95rem;
    opacity: 0.65;
  }

  &__next-duration {
    flex: none;
    font-size: 0.95rem;
    opacity: 0.65;
    font-variant-numeric: tabular-nums;
  }
}

// Landscape: the art on the left, everything else beside it
:root.layout--landscape .np-slide {
  .np-slide__content {
    flex-direction: row;
    gap: 6vw;
  }

  .np-slide__art {
    width: min(42vw, 62vh);
  }

  .np-slide__main {
    width: min(44vw, 640px);
    align-items: flex-start;
    text-align: left;
  }
}
</style>
