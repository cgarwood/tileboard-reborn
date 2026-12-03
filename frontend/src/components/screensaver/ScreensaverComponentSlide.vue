<template>
  <CustomBoundary :key="type" :label="`Screensaver slide ${type}`">
    <div class="component-slide" :class="config.class">
      <component
        :is="component"
        :config="config"
        :active="active"
        @update:requested-overlays="(r: OverlayRequests) => emit('update:requestedOverlays', r)"
      />
    </div>
  </CustomBoundary>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import CustomBoundary from '../CustomBoundary.vue';
import { getCustomSlide } from '../../utils/widgetRegistry';
import type { CustomSlideConfig, OverlayRequests } from '../../types/screensaver';

// A `custom_slides` entry with a `type` registered by a module resource. The registered component
// draws the slide; a failure leaves it blank (and is listed in Issues).
const props = defineProps<{
  type: string;
  config: CustomSlideConfig;
  active: boolean;
}>();
const emit = defineEmits<{ 'update:requestedOverlays': [requests: OverlayRequests] }>();

const component = computed(() => getCustomSlide(props.type));
</script>

<style lang="scss" scoped>
// Same backdrop as the built-in custom slide: a dark gradient over `background`, if any
.component-slide {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(160deg, rgba(10, 22, 40, 0.72) 0%, rgba(22, 32, 50, 0.72) 100%),
    var(--slide-bg, none) center / cover no-repeat;
  color: #fff;
  overflow: hidden;
}
</style>
