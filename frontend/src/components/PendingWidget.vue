<template>
  <!-- Stands in for a widget whose type a module resource may still register -->
  <BaseWidget :widget="widget" class="widget-pending" />
</template>

<script setup lang="ts">
import BaseWidget from './BaseWidget.vue';
import type { Widget } from '../types/widgets';

defineProps<{ widget: Widget }>();
</script>

<style lang="scss">
.widget-pending {
  background: var(--pending-widget-background, rgba(127, 127, 127, 0.15));
}
</style>
