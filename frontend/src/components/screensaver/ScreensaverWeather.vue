<template>
  <div
    v-if="entity"
    class="screensaver-weather"
    :class="{ 'screensaver-weather--clickable': (context?.weatherSlideCount.value ?? 0) > 0 }"
    @click.stop="context?.goToNearestWeatherSlide()"
  >
    <q-icon :name="icon" class="screensaver-weather__icon" />
    <div class="screensaver-weather__info">
      <div class="screensaver-weather__temp">
        {{ temperatureDisplay }}<span class="screensaver-weather__unit">{{ unit }}</span>
      </div>
      <div class="screensaver-weather__condition">{{ condition }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useScreensaverStore } from '../../stores/screensaver';
import { useScreensaverContext } from '../../composables/useScreensaverContext';
import { useWeatherEntity } from '../../composables/useWeatherEntity';
import type { OverlayMode, ScreensaverOverlayConfig } from '../../types/screensaver';

// No compact mode: shown full.
const props = defineProps<{ config: ScreensaverOverlayConfig; mode: OverlayMode }>();

const screensaverStore = useScreensaverStore();
const context = useScreensaverContext();

const { entity, temperatureDisplay, unit, condition, icon } = useWeatherEntity(
  () => props.config.entity ?? screensaverStore.weatherEntity,
);
</script>

<style lang="scss" scoped>
.screensaver-weather {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  color: #fff;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.9);
  user-select: none;
  // Overlay regions let taps through to the slides; this one handles its own.
  pointer-events: auto;

  &--clickable {
    cursor: pointer;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.8;
    }
  }

  &__icon {
    font-size: 4.5rem;
  }

  &__info {
    display: flex;
    flex-direction: column;
  }

  &__temp {
    font-size: 2.5rem;
    font-weight: 400;
    line-height: 1.1;
    display: flex;
    align-items: flex-start;
  }

  &__unit {
    font-size: 1.2rem;
    font-weight: 400;
    margin-top: 0.2rem;
    margin-left: 0.1rem;
  }

  &__condition {
    font-size: 1rem;
    font-weight: 500;
    opacity: 0.85;
  }
}
</style>
