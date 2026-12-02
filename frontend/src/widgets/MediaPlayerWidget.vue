<template>
  <BaseWidget
    :widget="widget"
    :class="{ 'media-player--art': !!art, [`media-player--art-${artMode}`]: !!art }"
    :style="[backgroundStyle, { cursor: 'pointer' }]"
    @click="handleClick"
  >
    <template v-if="art">
      <div
        v-if="artMode !== 'cover'"
        class="media-player__blur"
        :style="{ backgroundImage: cssUrl(art) }"
      />
      <img
        v-if="artMode !== 'blur'"
        :src="art"
        class="media-player__art"
        :class="`media-player__art--${artMode}`"
        :style="artMode === 'side' ? { width: sideArtWidth } : undefined"
        alt=""
        @error="artFailed = true"
      />
      <div class="media-player__scrim" />
    </template>

    <!-- 1×1: artwork or icon, play/pause, title -->
    <q-card-section v-if="size === 'micro'" class="widget-body widget-body--micro q-pa-sm">
      <div class="state-area">
        <q-btn
          v-if="buttons.length"
          flat
          round
          dense
          color="white"
          :icon="buttons[0]!.icon"
          :aria-label="buttons[0]!.label"
          class="media-player__btn media-player__btn--micro"
          :class="{ 'media-player__btn--active': buttons[0]!.active }"
          @click.stop="run(buttons[0]!)"
        />
        <q-icon v-else-if="!art" :name="iconName" size="28px" color="white" :style="iconStyle" />
      </div>
      <div class="label-group">
        <div class="title ellipsis">{{ title }}</div>
      </div>
    </q-card-section>

    <!-- One row: thumbnail, track, controls -->
    <q-card-section
      v-else-if="size === 'short'"
      class="widget-body widget-body--short q-pa-sm media-player__row"
    >
      <div class="media-player__thumb">
        <img v-if="art" :src="art" alt="" />
        <q-icon v-else :name="iconName" size="26px" color="white" :style="iconStyle" />
      </div>
      <div class="label-group">
        <div class="media-player__track ellipsis">{{ primaryText }}</div>
        <div v-if="secondaryText" class="media-player__artist ellipsis">{{ secondaryText }}</div>
      </div>
      <div v-if="buttons.length" class="media-player__controls" @click.stop>
        <q-btn
          v-for="b in buttons"
          :key="b.name"
          flat
          round
          dense
          size="sm"
          color="white"
          :icon="b.icon"
          :aria-label="b.label"
          class="media-player__btn"
          :class="{ 'media-player__btn--active': b.active }"
          @click.stop="run(b)"
        />
      </div>
    </q-card-section>

    <!-- 2 rows and up -->
    <q-card-section v-else class="widget-body q-pa-sm media-player__body">
      <div class="media-player__header" :style="contentStyle">
        <q-icon v-if="!art" :name="iconName" size="18px" color="white" :style="iconStyle" />
        <span class="ellipsis">{{ title }}</span>
      </div>
      <div v-if="badgeText" class="state-badge" :class="{ 'state-badge--restricted': isLocked }">
        {{ badgeText }}
      </div>
      <div class="media-player__bottom" :style="contentStyle">
        <div class="media-player__info">
          <div class="media-player__track ellipsis">{{ primaryText }}</div>
          <div v-if="secondaryText" class="media-player__artist ellipsis">{{ secondaryText }}</div>
        </div>
        <div v-if="buttons.length" class="media-player__controls" @click.stop>
          <q-btn
            v-for="b in buttons"
            :key="b.name"
            flat
            round
            dense
            color="white"
            :icon="b.icon"
            :aria-label="b.label"
            class="media-player__btn"
            :class="{ 'media-player__btn--active': b.active }"
            @click.stop="run(b)"
          />
        </div>
      </div>
    </q-card-section>

    <div v-if="progress != null" class="media-player__progress">
      <div class="media-player__progress-fill" :style="{ transform: `scaleX(${progress})` }" />
    </div>
  </BaseWidget>
</template>

<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('media_player', { width: 4, height: 2 });
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseWidget from '../components/BaseWidget.vue';
import { useWidget } from '../composables/useWidget';
import { useWidgetSize } from '../composables/useWidgetSize';
import { useRestriction } from '../composables/useRestriction';
import { useMediaPlayer, useMediaPosition } from '../composables/useMediaPlayer';
import {
  DEFAULT_MEDIA_CONTROLS,
  isMediaControlName,
  useMediaControls,
  type MediaControlButton,
  type MediaControlName,
} from '../composables/useMediaControls';
import { useMoreInfoStore } from '../stores/more-info';
import { useIssuesStore } from '../stores/issues';
import { getEntityIcon } from '../utils/haIcons';
import { formatEntityState } from '../utils/stateDisplay';
import { joinMediaText } from '../utils/mediaPlayer';
import type { Widget } from '../types/widgets';

const props = defineProps<{ widget: Widget }>();

const { title, subtitle, icon, iconColor, backgroundStyle, stateBadge } = useWidget(
  () => props.widget,
);
const { withUnlock, isLocked } = useRestriction(() => props.widget);
const { size, width, height } = useWidgetSize(() => props.widget);

const player = useMediaPlayer(() => props.widget.entity);
const { position, progress: rawProgress, canSeek } = useMediaPosition(player);

// --- Config ---

const configuredControls = computed<MediaControlName[]>(() => {
  const raw = props.widget.controls;
  if (!Array.isArray(raw)) return DEFAULT_MEDIA_CONTROLS;
  return raw.filter(isMediaControlName);
});

{
  const raw = props.widget.controls;
  const unknown = Array.isArray(raw) ? raw.filter((n) => !isMediaControlName(n)) : [];
  if (raw !== undefined && !Array.isArray(raw)) {
    useIssuesStore().report('config', 'media_player widget: `controls` must be a list', {
      level: 'warning',
    });
  } else if (unknown.length) {
    useIssuesStore().report(
      'config',
      `media_player widget: unknown controls ${unknown.map((n) => `\`${String(n)}\``).join(', ')}`,
      { level: 'warning' },
    );
  }
}

const seekStep = computed(() => {
  const s = props.widget.seek_step;
  return typeof s === 'number' && s > 0 ? s : 15;
});

const allButtons = useMediaControls(player, () => configuredControls.value, {
  seekStep: () => seekStep.value,
  position: () => position.value,
  canSeek: () => canSeek.value,
});

// --- Artwork ---

const artFailed = ref(false);
watch(player.artwork, () => (artFailed.value = false));

const art = computed(() =>
  props.widget.artwork !== false && player.isActive.value && !artFailed.value
    ? player.artwork.value
    : null,
);

/**
 * - `cover`: the art fills the tile (square-ish tiles and 1×1)
 * - `side`: sharp square art on the right over a blurred copy, on tiles at least twice as wide as
 *   they are high, so the art isn't cropped to a strip
 * - `blur`: blurred background only; the one-row layout shows a sharp thumbnail instead
 */
const artMode = computed<'cover' | 'side' | 'blur'>(() => {
  if (size.value === 'short') return 'blur';
  if (size.value === 'normal' && width.value >= height.value * 2) return 'side';
  return 'cover';
});

/** The square art's share of the tile width. */
const sideArtFraction = computed(() => height.value / width.value);
const sideArtWidth = computed(() => `${sideArtFraction.value * 100}%`);

// Text and controls stay clear of the side art's sharp part (its left 40% fades out)
const contentStyle = computed(() =>
  art.value && artMode.value === 'side'
    ? { right: `calc(${sideArtFraction.value * 60}% + 4px)` }
    : undefined,
);

function cssUrl(url: string): string {
  return `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")`;
}

// --- Text ---

const iconName = computed(
  () =>
    icon.value ??
    (player.attrs.value.icon as string | undefined) ??
    getEntityIcon(player.entity.value),
);
const iconStyle = computed(() => ({
  opacity: player.isOff.value ? 0.45 : 1,
  ...(iconColor.value ? { color: iconColor.value } : {}),
}));

const stateText = computed(() => formatEntityState(player.entity.value) ?? '');

/** The current item; the state ("Off", "Idle") when there isn't one. */
const primaryText = computed(() => {
  if (!player.isActive.value) return size.value === 'short' ? title.value : stateText.value;
  return player.mediaTitle.value ?? player.appName.value ?? stateText.value;
});

const secondaryText = computed(() => {
  if (subtitle.value) return subtitle.value;
  if (!player.isActive.value) return size.value === 'short' ? stateText.value : '';
  return (
    joinMediaText(player.mediaArtist.value ?? player.mediaSeries.value) ||
    (player.mediaTitle.value ? (player.appName.value ?? '') : '')
  );
});

const badgeText = computed(() => {
  if (stateBadge.value != null) return stateBadge.value;
  if (!player.isActive.value) return null;
  return player.appName.value ?? player.source.value;
});

const progress = computed(() =>
  props.widget.progress !== false && player.isActive.value ? rawProgress.value : null,
);

// --- Controls ---

// Most wanted first, when the tile can't fit them all
const PRIORITY: MediaControlName[] = ['play_pause', 'next', 'previous', 'power'];

/** Roughly two buttons per grid cell of free width. */
const maxButtons = computed(() => {
  if (size.value === 'micro') return 1;
  if (size.value === 'short') return Math.max(0, (width.value - 2) * 2);
  const free = art.value && artMode.value === 'side' ? 1 - sideArtFraction.value * 0.6 : 1;
  return Math.max(1, Math.floor(width.value * free * 2));
});

const buttons = computed(() => {
  const all = allButtons.value;
  const max = maxButtons.value;
  if (all.length <= max) return all;
  const rank = (b: MediaControlButton) => {
    const i = PRIORITY.indexOf(b.name);
    return i === -1 ? PRIORITY.length : i;
  };
  const keep = new Set([...all].sort((a, b) => rank(a) - rank(b)).slice(0, max));
  return all.filter((b) => keep.has(b));
});

function run(button: MediaControlButton) {
  withUnlock(() => button.run());
}

// A configured tap_action is run by BaseWidget; by default a tap opens the full player
const moreInfoStore = useMoreInfoStore();
function handleClick() {
  if (props.widget.tap_action !== undefined || props.widget.more_info?.disabled) return;
  withUnlock(() => moreInfoStore.open(undefined, props.widget));
}
</script>

<style lang="scss">
.widget-media_player {
  background: var(--media-player-widget-background);
  color: var(--text-light);

  &.state--playing {
    background: var(--media-player-widget-background-on);
  }

  // Artwork brings its own colours
  &.media-player--art {
    background: #000;
  }
}
</style>

<style lang="scss" scoped>
.media-player__blur {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  filter: blur(18px) brightness(0.5) saturate(1.2);
  // Hides the blur's soft edges
  transform: scale(1.2);
}

.media-player__art {
  position: absolute;
  object-fit: cover;

  &--cover {
    inset: 0;
    width: 100%;
    height: 100%;
  }

  &--side {
    top: 0;
    right: 0;
    height: 100%;
    // Fades into the blurred copy on its left
    -webkit-mask-image: linear-gradient(to right, transparent, #000 40%);
    mask-image: linear-gradient(to right, transparent, #000 40%);
  }
}

.media-player__scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.media-player--art-cover .media-player__scrim {
  background: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.45) 0%,
    rgba(0, 0, 0, 0) 30%,
    rgba(0, 0, 0, 0.25) 50%,
    rgba(0, 0, 0, 0.8) 100%
  );
}

.media-player--art-side .media-player__scrim {
  background: linear-gradient(to right, rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0) 60%);
}

.media-player--art .widget-body {
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
}

.media-player__header {
  position: absolute;
  top: 6px;
  left: 8px;
  right: 64px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--widget-subtitle-color, var(--text-light));
  font-size: 0.7rem;
  line-height: 1.2;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.08rem;
  opacity: 0.8;
}

.media-player__bottom {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.media-player__info {
  min-width: 0;
}

.media-player__track {
  color: var(--widget-title-color, var(--text-light));
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.25;
}

.media-player__artist {
  color: var(--widget-subtitle-color, var(--text-light));
  font-size: 0.8rem;
  line-height: 1.25;
  opacity: 0.8;
}

.media-player__controls {
  display: flex;
  align-items: center;
  margin-left: -6px;
}

.media-player__btn {
  opacity: 0.9;

  &--active {
    color: var(--q-primary) !important;
  }

  &--micro {
    background: rgba(0, 0, 0, 0.35);
  }
}

// One row: thumbnail | track | controls
.media-player__row {
  .label-group {
    flex: 1 1 auto;
    min-width: 0;
  }

  .media-player__track {
    font-size: 0.85rem;
  }

  .media-player__artist {
    font-size: 0.75rem;
  }

  .media-player__controls {
    order: 3;
    flex: none;
    margin-left: 0;
  }
}

.media-player__thumb {
  flex: none;
  height: 100%;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  }
}

.media-player__progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.2);
  pointer-events: none;
}

.media-player__progress-fill {
  height: 100%;
  background: var(--media-player-progress-color, #fff);
  transform-origin: left;
  // No transition: a running transition keeps kiosk WebViews recompositing the whole screen
  // every frame (measured ~19% of a core), and the bar only moves a pixel or two per tick.
}
</style>
