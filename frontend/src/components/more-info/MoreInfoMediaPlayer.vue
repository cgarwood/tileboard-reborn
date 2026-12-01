<template>
  <div class="mi-media" :class="{ 'mi-media--off': player.isOff.value }">
    <div v-if="art" class="mi-media__backdrop" :style="{ backgroundImage: cssUrl(art) }" />

    <div class="mi-media__art-col">
      <div class="mi-media__art">
        <img v-if="art" :src="art" alt="" @error="artFailed = true" />
        <q-icon v-else :name="placeholderIcon" size="72px" />
      </div>
    </div>

    <div class="mi-media__main">
      <div class="mi-media__info">
        <div class="mi-media__title">{{ titleText }}</div>
        <div v-if="artistText" class="mi-media__artist ellipsis">{{ artistText }}</div>
        <div v-if="albumText" class="mi-media__album ellipsis">{{ albumText }}</div>
      </div>

      <!-- Off: just a way to turn it on -->
      <div v-if="player.isOff.value" class="mi-media__power-on">
        <q-btn
          v-if="supports(F.TURN_ON)"
          unelevated
          rounded
          color="primary"
          icon="mdi-power"
          label="Turn on"
          @click="player.togglePower()"
        />
      </div>

      <template v-else>
        <div v-if="duration != null" class="mi-media__progress">
          <q-slider
            :model-value="seekValue"
            :min="0"
            :max="duration"
            :step="1"
            :readonly="!canSeek"
            color="white"
            track-color="grey-8"
            thumb-size="14px"
            class="mi-media__seek"
            :class="{ 'mi-media__seek--readonly': !canSeek }"
            @update:model-value="(v) => (seekDrag = v)"
            @change="commitSeek"
          />
          <div class="mi-media__times">
            <span>{{ formatMediaTime(seekValue) }}</span>
            <span>{{ formatMediaTime(duration) }}</span>
          </div>
        </div>

        <div class="mi-media__transport">
          <q-btn
            v-if="supports(F.SHUFFLE_SET)"
            flat
            round
            :icon="player.shuffle.value ? 'mdi-shuffle' : 'mdi-shuffle-disabled'"
            :class="{ 'mi-media__toggle--on': player.shuffle.value }"
            aria-label="Shuffle"
            @click="player.toggleShuffle()"
          />
          <q-btn
            v-if="supports(F.PREVIOUS_TRACK)"
            flat
            round
            size="lg"
            icon="mdi-skip-previous"
            aria-label="Previous"
            @click="player.previous()"
          />
          <q-btn
            v-if="canSeek"
            flat
            round
            :icon="seekIcon('mdi-rewind')"
            :aria-label="`Back ${seekStep}s`"
            @click="seekBy(-seekStep)"
          />
          <q-btn
            v-if="supports(F.PAUSE) || supports(F.PLAY)"
            round
            unelevated
            size="lg"
            color="white"
            text-color="black"
            :icon="playIcon"
            :aria-label="player.isPlaying.value ? 'Pause' : 'Play'"
            class="mi-media__play"
            @click="player.playPause()"
          />
          <q-btn
            v-if="canSeek"
            flat
            round
            :icon="seekIcon('mdi-fast-forward')"
            :aria-label="`Forward ${seekStep}s`"
            @click="seekBy(seekStep)"
          />
          <q-btn
            v-if="supports(F.NEXT_TRACK)"
            flat
            round
            size="lg"
            icon="mdi-skip-next"
            aria-label="Next"
            @click="player.next()"
          />
          <q-btn
            v-if="supports(F.REPEAT_SET)"
            flat
            round
            :icon="repeatIcon"
            :class="{ 'mi-media__toggle--on': player.repeat.value !== 'off' }"
            aria-label="Repeat"
            @click="player.cycleRepeat()"
          />
        </div>

        <div v-if="hasVolume" class="mi-media__volume">
          <q-btn
            v-if="supports(F.VOLUME_MUTE)"
            flat
            round
            dense
            :icon="player.muted.value ? 'mdi-volume-off' : 'mdi-volume-high'"
            :class="{ 'mi-media__toggle--on': player.muted.value }"
            aria-label="Mute"
            @click="player.toggleMute()"
          />
          <q-icon v-else name="mdi-volume-high" size="24px" class="mi-media__volume-icon" />
          <template v-if="supports(F.VOLUME_SET) && player.volume.value != null">
            <q-slider
              :model-value="volumeValue"
              :min="0"
              :max="100"
              color="white"
              track-color="grey-8"
              class="mi-media__volume-slider"
              @update:model-value="(v) => (volumeDrag = v)"
              @change="commitVolume"
            />
            <span class="mi-media__volume-value">{{ volumeValue }}</span>
          </template>
          <template v-else-if="supports(F.VOLUME_STEP) || supports(F.VOLUME_SET)">
            <q-space />
            <q-btn
              flat
              round
              icon="mdi-volume-minus"
              aria-label="Volume down"
              @click="player.volumeDown()"
            />
            <q-btn
              flat
              round
              icon="mdi-volume-plus"
              aria-label="Volume up"
              @click="player.volumeUp()"
            />
          </template>
        </div>

        <div v-if="showSource || showSoundMode" class="mi-media__selects">
          <q-select
            v-if="showSource"
            :model-value="player.source.value"
            :options="player.sourceList.value"
            label="Source"
            dark
            dense
            outlined
            options-dark
            class="mi-media__select"
            @update:model-value="(v: string) => player.selectSource(v)"
          />
          <q-select
            v-if="showSoundMode"
            :model-value="player.soundMode.value"
            :options="player.soundModeList.value"
            label="Sound mode"
            dark
            dense
            outlined
            options-dark
            class="mi-media__select"
            @update:model-value="(v: string) => player.selectSoundMode(v)"
          />
        </div>

        <div class="mi-media__footer">
          <span class="mi-media__state">{{ footerText }}</span>
          <q-space />
          <q-btn
            v-if="supports(F.STOP) && player.isActive.value"
            flat
            dense
            no-caps
            icon="mdi-stop"
            label="Stop"
            @click="player.stop()"
          />
          <q-btn
            v-if="supports(F.TURN_OFF)"
            flat
            dense
            no-caps
            icon="mdi-power"
            label="Turn off"
            @click="player.togglePower()"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMediaPlayer, useMediaPosition } from '../../composables/useMediaPlayer';
import { getEntityIcon } from '../../utils/haIcons';
import { formatEntityState } from '../../utils/stateDisplay';
import { MediaPlayerFeature as F, formatMediaTime, joinMediaText } from '../../utils/mediaPlayer';

const props = defineProps<{
  entityId: string;
  /** Seconds the rewind/fast-forward buttons jump; from the widget's `seek_step`. */
  seekStep?: number | undefined;
}>();

const player = useMediaPlayer(() => props.entityId);
const { supports } = player;
const { position, duration, canSeek } = useMediaPosition(player);

const seekStep = computed(() => (props.seekStep && props.seekStep > 0 ? props.seekStep : 15));

// --- Artwork ---

const artFailed = ref(false);
watch(player.artwork, () => (artFailed.value = false));
const art = computed(() => (artFailed.value ? null : player.artwork.value));

const placeholderIcon = computed(
  () => (player.attrs.value.icon as string | undefined) ?? getEntityIcon(player.entity.value),
);

function cssUrl(url: string): string {
  return `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")`;
}

// --- Text ---

const stateText = computed(() => formatEntityState(player.entity.value) ?? '');

const titleText = computed(() => {
  if (!player.isActive.value) return player.isOff.value ? 'Off' : 'Nothing playing';
  return player.mediaTitle.value ?? player.appName.value ?? stateText.value;
});

const artistText = computed(() =>
  player.isActive.value ? (player.mediaArtist.value ?? player.mediaSeries.value ?? '') : '',
);

const albumText = computed(() => {
  if (!player.isActive.value) return '';
  const a = player.attrs.value;
  const text = (v: unknown) => (typeof v === 'number' || typeof v === 'string' ? String(v) : '');
  const season = text(a.media_season);
  const episode = text(a.media_episode);
  const label = season ? `S${season}${episode ? `E${episode}` : ''}` : '';
  return joinMediaText(player.mediaAlbum.value, label);
});

/** State, plus the app when it isn't already the title. */
const footerText = computed(() => {
  const app = player.appName.value ?? player.source.value;
  return joinMediaText(stateText.value, app !== titleText.value ? app : null);
});

// --- Transport ---

const playIcon = computed(() => {
  if (!player.isPlaying.value) return 'mdi-play';
  return supports(F.PAUSE) ? 'mdi-pause' : 'mdi-stop';
});

const repeatIcon = computed(() => {
  const r = player.repeat.value;
  return r === 'one' ? 'mdi-repeat-once' : r === 'all' ? 'mdi-repeat' : 'mdi-repeat-off';
});

const NUMBERED_SEEK_ICONS = new Set([5, 10, 15, 30, 45, 60]);
function seekIcon(base: string): string {
  return NUMBERED_SEEK_ICONS.has(seekStep.value) ? `${base}-${seekStep.value}` : base;
}

function seekBy(delta: number) {
  if (position.value != null) player.seek(position.value + delta);
}

// While the thumb is dragged it shows the drag position, not the playing one
const seekDrag = ref<number | null>(null);
const seekValue = computed(() => seekDrag.value ?? position.value ?? 0);

function commitSeek(v: number | null) {
  if (v != null && canSeek.value) player.seek(v);
  seekDrag.value = null;
}

// --- Volume ---

const hasVolume = computed(
  () => supports(F.VOLUME_SET) || supports(F.VOLUME_STEP) || supports(F.VOLUME_MUTE),
);

const volumeDrag = ref<number | null>(null);
const volumeValue = computed(
  () => volumeDrag.value ?? Math.round((player.volume.value ?? 0) * 100),
);

function commitVolume(v: number | null) {
  if (v != null) player.setVolume(v / 100);
  volumeDrag.value = null;
}

// --- Source and sound mode ---

const showSource = computed(() => supports(F.SELECT_SOURCE) && player.sourceList.value.length > 0);
const showSoundMode = computed(
  () => supports(F.SELECT_SOUND_MODE) && player.soundModeList.value.length > 0,
);
</script>

<style lang="scss" scoped>
.mi-media {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 20px;
  overflow: hidden;
  color: #fff;

  &__backdrop {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    filter: blur(40px) brightness(0.35) saturate(1.3);
    transform: scale(1.3);
    pointer-events: none;
  }

  &__art-col,
  &__main {
    position: relative;
  }

  &__art-col {
    display: flex;
    justify-content: center;
  }

  &__art {
    width: min(240px, 60vw);
    aspect-ratio: 1;
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.5);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__main {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__info {
    text-align: center;
    min-width: 0;
  }

  &__title {
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.25;
    // Long titles wrap to two lines, then ellipsize
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__artist {
    font-size: 1rem;
    opacity: 0.8;
    margin-top: 2px;
  }

  &__album {
    font-size: 0.85rem;
    opacity: 0.6;
    margin-top: 2px;
  }

  &__power-on {
    display: flex;
    justify-content: center;
    padding: 8px 0 4px;
  }

  &__progress {
    padding: 0 4px;
  }

  &__seek--readonly :deep(.q-slider__thumb) {
    display: none;
  }

  &__times {
    display: flex;
    justify-content: space-between;
    margin-top: -6px;
    font-size: 0.75rem;
    opacity: 0.65;
    font-variant-numeric: tabular-nums;
  }

  &__transport {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    flex-wrap: wrap;
  }

  &__play {
    margin: 0 8px;
  }

  &__toggle--on {
    color: var(--q-primary);
  }

  &__volume {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 4px;
  }

  &__volume-icon {
    opacity: 0.7;
  }

  &__volume-slider {
    flex: 1;
  }

  &__volume-value {
    width: 2.2em;
    text-align: right;
    font-size: 0.85rem;
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }

  &__selects {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  &__select {
    flex: 1 1 160px;
    min-width: 0;
  }

  &__footer {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.85rem;
  }

  &__state {
    opacity: 0.65;
  }
}

// Landscape: art on the left, everything else beside it (the dialog is widened for this view)
:root.layout--landscape .mi-media {
  flex-direction: row;
  align-items: center;
  gap: 24px;
  padding: 24px;

  .mi-media__art {
    width: min(280px, 38vh);
  }

  .mi-media__info {
    text-align: left;
  }

  .mi-media__transport {
    justify-content: flex-start;
  }
}
</style>
