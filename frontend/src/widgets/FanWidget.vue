<template>
  <BaseWidget
    :widget="widget"
    :style="[backgroundStyle, { cursor: 'pointer' }]"
    @click="handleClick"
  >
    <q-card-section class="widget-body q-pa-sm" :class="bodyClass">
      <div class="state-area">
        <q-icon
          :name="iconName"
          :size="iconSize"
          color="white"
          :class="{
            'fan-spin': isOn,
            'fan-spin--fast': isOn && percentage >= 66,
            'fan-spin--slow': isOn && percentage < 34,
          }"
          :style="{ opacity: isOn ? 1 : 0.45 }"
        />
      </div>

      <div
        v-if="badgeText && !isMicro"
        class="state-badge"
        :class="{ 'state-badge--restricted': isLocked }"
      >
        {{ badgeText }}
      </div>
      <div class="label-group" :class="{ 'label-group--beside-controls': size === 'normal' }">
        <div v-if="subtitle && !isMicro" class="subtitle">{{ subtitle }}</div>
        <div class="title ellipsis">{{ title }}</div>
      </div>

      <LevelButtons
        v-if="showControls"
        :can-increase="level.canIncrease.value"
        :can-decrease="level.canDecrease.value"
        @adjust="level.adjust"
      />
    </q-card-section>
  </BaseWidget>
</template>

<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('fan', { width: 2, height: 2 });
</script>

<script setup lang="ts">
import { computed } from 'vue';
import BaseWidget from '../components/BaseWidget.vue';
import LevelButtons from '../components/widgets/LevelButtons.vue';
import { useLevelControl } from '../composables/useLevelControl';
import { useWidget } from '../composables/useWidget';
import { useWidgetSize } from '../composables/useWidgetSize';
import { useRestriction } from '../composables/useRestriction';
import { useHomeAssistantStore } from '../stores/home-assistant';
import type { Widget } from '../types/widgets';

const props = defineProps<{ widget: Widget }>();

const haStore = useHomeAssistantStore();
const { title, subtitle, icon, isOn, entity, backgroundStyle, stateBadge } = useWidget(
  () => props.widget,
);
const { withUnlock, isLocked } = useRestriction(() => props.widget);

const { size, width, bodyClass, iconSize } = useWidgetSize(() => props.widget);
const isMicro = computed(() => size.value === 'micro');
// A one-row tile only has room for the +/− buttons (in a row) when it's at least 3 wide
const showControls = computed(
  () => size.value === 'normal' || (size.value === 'short' && width.value >= 3),
);

const percentage = computed(() => (entity.value?.attributes.percentage as number | undefined) ?? 0);

const step = computed(() => {
  const attr = entity.value?.attributes.percentage_step as number | undefined;
  return attr ?? 33;
});

const iconName = computed(() => icon.value ?? (isOn.value ? 'mdi-fan' : 'mdi-fan-off'));

const badgeText = computed(() => {
  if (stateBadge.value != null) return stateBadge.value;
  if (isOn.value && percentage.value > 0) return `${percentage.value}%`;
  return null;
});

function toggle() {
  if (!props.widget.entity) return;
  void haStore.callService('homeassistant', 'toggle', { entity_id: props.widget.entity });
}

const level = useLevelControl({
  value: () => percentage.value,
  step: () => step.value,
  min: () => 0,
  max: () => 100,
  enabled: () => isOn.value,
  withUnlock,
  set: (value) => {
    if (!props.widget.entity) return;
    void haStore.callService('fan', 'set_percentage', {
      entity_id: props.widget.entity,
      percentage: value,
    });
  },
});

// A configured tap_action is run by BaseWidget; this is only the default tap
function handleClick() {
  if (props.widget.tap_action !== undefined) return;
  withUnlock(() => {
    toggle();
  });
}
</script>

<style lang="scss">
.widget-fan {
  background: var(--fan-widget-background);
  color: var(--text-light);

  &.state--on {
    background: var(--fan-widget-background-on);
  }
}
</style>

<style lang="scss" scoped>
@keyframes fan-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.fan-spin {
  animation: fan-rotate 2.5s linear infinite;

  &--slow {
    animation-duration: 3s;
  }

  &--fast {
    animation-duration: 1s;
  }
}
</style>
