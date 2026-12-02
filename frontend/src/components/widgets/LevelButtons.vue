<template>
  <div class="level-buttons" @click.stop>
    <q-btn
      flat
      dense
      round
      icon="mdi-plus"
      size="xs"
      color="white"
      :disable="!canIncrease"
      @click.stop="emit('adjust', 1)"
    />
    <q-btn
      flat
      dense
      round
      icon="mdi-minus"
      size="xs"
      color="white"
      :disable="!canDecrease"
      @click.stop="emit('adjust', -1)"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * The +/− pair in a widget's bottom-right corner (side by side in a one-row tile). Pair it with
 * useLevelControl, and give the label group `label-group--beside-controls` to keep it clear.
 */
defineProps<{ canIncrease: boolean; canDecrease: boolean }>();
const emit = defineEmits<{ adjust: [direction: 1 | -1] }>();
</script>

<style lang="scss" scoped>
.level-buttons {
  position: absolute;
  bottom: 4px;
  right: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

// One-row tile: the buttons sit side by side after the badge
.widget-body--short .level-buttons {
  position: static;
  order: 3;
  flex: none;
  flex-direction: row;
  gap: 0;
}
</style>
