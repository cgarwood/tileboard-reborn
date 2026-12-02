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
          :style="{ opacity: isOn ? iconOpacity : 0.45 }"
          color="white"
        />
      </div>

      <div
        v-if="badgeText && !isMicro"
        class="state-badge"
        :class="{ 'state-badge--restricted': isLocked }"
      >
        {{ badgeText }}
      </div>
      <div
        class="label-group"
        :class="{ 'label-group--beside-controls': supportsDimming && size === 'normal' }"
      >
        <div v-if="subtitle && !isMicro" class="subtitle">{{ subtitle }}</div>
        <div class="title ellipsis">{{ title }}</div>
      </div>

      <LevelButtons
        v-if="supportsDimming && showControls"
        :can-increase="level.canIncrease.value"
        :can-decrease="level.canDecrease.value"
        @adjust="level.adjust"
      />
    </q-card-section>
  </BaseWidget>
</template>

<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('light', { width: 2, height: 2 });
</script>

<script setup lang="ts">
import { computed } from 'vue';
import BaseWidget from '../components/BaseWidget.vue';
import LevelButtons from '../components/widgets/LevelButtons.vue';
import { useLevelControl } from '../composables/useLevelControl';
import { lightBrightnessPercent, lightSupportsBrightness } from '../utils/light';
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

const supportsDimming = computed(() => lightSupportsBrightness(entity.value));
const brightnessPercent = computed(() => lightBrightnessPercent(entity.value) ?? 0);

// Dim the icon when light is at lower brightness
const iconOpacity = computed(() => {
  if (!supportsDimming.value || !isOn.value) return 1;
  return 0.4 + (brightnessPercent.value / 100) * 0.6;
});

const step = computed(() => (props.widget.step as number | undefined) ?? 10);

const iconName = computed(
  () => icon.value ?? (isOn.value ? 'mdi-lightbulb' : 'mdi-lightbulb-off-outline'),
);

const badgeText = computed(() => {
  if (stateBadge.value != null) return stateBadge.value;
  if (isOn.value && supportsDimming.value) return `${brightnessPercent.value}%`;
  return null;
});

function toggle() {
  if (!props.widget.entity) return;
  void haStore.callService('homeassistant', 'toggle', { entity_id: props.widget.entity });
}

const level = useLevelControl({
  value: () => brightnessPercent.value,
  step: () => step.value,
  min: () => 1,
  max: () => 100,
  enabled: () => isOn.value,
  withUnlock,
  set: (pct) => {
    if (!props.widget.entity) return;
    void haStore.callService('light', 'turn_on', {
      entity_id: props.widget.entity,
      brightness_pct: pct,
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
.widget-light {
  background: var(--light-widget-background);
  color: var(--text-light);

  &.state--on {
    background: var(--light-widget-background-on);
  }
}
</style>
