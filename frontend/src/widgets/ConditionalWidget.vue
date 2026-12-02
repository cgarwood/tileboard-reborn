<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('conditional', { width: 2, height: 2 });
</script>

<script setup lang="ts">
import { computed, type CSSProperties } from 'vue';
import { rendererFor } from '../components/widgetMap';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { sizeWithCaseGrid, useWidgetGrid, WIDGET_GRID_GAP } from '../composables/useWidgetGrid';
import { activeCaseIndex, conditionalCase } from '../utils/conditionalWidget';
import type { Widget } from '../types/widgets';

const props = defineProps<{ widget: Widget }>();

const haStore = useHomeAssistantStore();

// The cases are evaluated once per change, into a number, so the active branch (and everything
// built from it) only changes when a different case wins.
const activeIndex = computed(() => activeCaseIndex(props.widget, haStore.states));
const active = computed(() => conditionalCase(props.widget, activeIndex.value));
const { items } = useWidgetGrid(() => active.value.widgets);

// Tracks are sized from the slot, not the section's grid_size, so inner cells match outer cells
// exactly (the slot spans n cells plus n-1 gaps). Content past the slot gets implicit tracks of
// the same size and is clipped.
const gridStyle = computed<CSSProperties>(() => {
  const { width, height } = sizeWithCaseGrid(props.widget, active.value.grid);
  const track = (n: number) => `calc((100% - ${(n - 1) * WIDGET_GRID_GAP}px) / ${n})`;
  return {
    gridTemplateColumns: `repeat(${width}, ${track(width)})`,
    gridTemplateRows: `repeat(${height}, ${track(height)})`,
    gridAutoColumns: track(width),
    gridAutoRows: track(height),
    gap: `${WIDGET_GRID_GAP}px`,
  };
});
</script>

<template>
  <div class="widget-conditional" :style="gridStyle">
    <div v-for="item in items" :key="`${active.key}-${item.index}`" :style="item.style">
      <component :is="rendererFor(item.widget)" :widget="item.widget" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.widget-conditional {
  display: grid;
  height: 100%;
  overflow: hidden;
}
</style>
