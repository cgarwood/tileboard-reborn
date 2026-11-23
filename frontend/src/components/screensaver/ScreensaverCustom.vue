<template>
  <template v-if="content">
    <!-- Markup comes from the dashboard config; useCustomSlide escapes interpolated entity values -->
    <div v-if="content.html" :class="rootClass" v-html="content.html" />
    <div v-else :class="[rootClass, 'screensaver-custom--card']">
      <q-icon v-if="content.icon" :name="content.icon" class="screensaver-custom__icon" />
      <div class="screensaver-custom__body">
        <div v-if="content.header && !compact" class="screensaver-custom__header">
          {{ content.header }}
        </div>
        <div v-if="content.title" class="screensaver-custom__title">{{ content.title }}</div>
        <!-- prettier-ignore -->
        <div v-if="content.text" class="screensaver-custom__text">{{ content.text }}</div>
        <div v-if="content.footer && !compact" class="screensaver-custom__footer">
          {{ content.footer }}
        </div>
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCustomSlide } from '../../composables/useCustomSlide';
import { useScopedCss } from '../../composables/useScopedCss';
import type { CustomOverlayConfig, OverlayMode } from '../../types/screensaver';

// Compact leaves out the header and footer and uses smaller type. HTML overlays get the
// `screensaver-custom--compact` class to style themselves.
const props = defineProps<{ config: CustomOverlayConfig; mode: OverlayMode }>();

// Same rules as a custom slide: nothing is shown while the entity is unavailable or the main
// text (or title) is empty.
const content = useCustomSlide(() => props.config);
const { scopeClass } = useScopedCss(() => props.config.css);

const compact = computed(() => props.mode === 'compact');

const rootClass = computed(() => [
  'screensaver-custom',
  { 'screensaver-custom--compact': compact.value },
  props.config.class,
  scopeClass.value,
]);
</script>

<style lang="scss" scoped>
.screensaver-custom {
  max-width: min(640px, 100%);
  color: #fff;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
  pointer-events: none;
  user-select: none;

  &--card {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__icon {
    flex-shrink: 0;
    font-size: 3rem;
  }

  &__body {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__header {
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    opacity: 0.75;
  }

  &__title {
    font-size: 1.5rem;
    font-weight: 500;
    line-height: 1.2;
  }

  &__text {
    font-size: 1.15rem;
    line-height: 1.3;
    white-space: pre-line;
  }

  &__footer {
    font-size: 0.85rem;
    opacity: 0.7;
  }

  &--compact {
    &.screensaver-custom--card {
      gap: 8px;
    }

    .screensaver-custom__icon {
      font-size: 1.6rem;
    }

    .screensaver-custom__title {
      font-size: 1.1rem;
    }

    .screensaver-custom__text {
      font-size: 1rem;
    }
  }
}
</style>
