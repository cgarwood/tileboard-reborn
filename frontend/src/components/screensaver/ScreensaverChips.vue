<template>
  <div
    v-if="chips.length"
    class="screensaver-chips"
    :class="{ 'screensaver-chips--compact': mode === 'compact' }"
  >
    <div v-for="chip in chips" :key="chip.key" class="screensaver-chips__chip">
      <q-icon :name="chip.icon" class="screensaver-chips__icon" :style="{ color: chip.color }" />
      <span v-if="chip.name" class="screensaver-chips__name">{{ chip.name }}</span>
      <span class="screensaver-chips__state">{{ chip.state }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { useHomeAssistantStore } from '../../stores/home-assistant';
import { useIssuesStore } from '../../stores/issues';
import { evaluateVisibility } from '../../composables/useVisibility';
import { resolveWidgetProp } from '../../utils/resolveWidgetProp';
import type { PropResolveContext } from '../../utils/resolveWidgetProp';
import { getEntityIcon } from '../../utils/haIcons';
import { formatEntityState, roundToDecimals } from '../../utils/stateDisplay';
import type { ChipsOverlayConfig, OverlayChipConfig, OverlayMode } from '../../types/screensaver';

// Compact leaves out the names and makes the chips smaller.
const props = defineProps<{ config: ChipsOverlayConfig; mode: OverlayMode }>();

const haStore = useHomeAssistantStore();
const issues = useIssuesStore();
const NULL_ENTITY = { state: null, attributes: {} };

const chipConfigs = computed<OverlayChipConfig[]>(() =>
  (props.config.entities ?? []).map((c) => (typeof c === 'string' ? { entity: c } : c)),
);

// A typo'd entity would otherwise just be missing. Entities arrive after connecting, so only
// report once they have.
watchEffect(() => {
  if (!haStore.entitiesLoaded) return;
  for (const chip of chipConfigs.value) {
    if (!chip?.entity || !(chip.entity in haStore.states)) {
      issues.report(
        'config',
        `Unknown entity ${JSON.stringify(chip?.entity)} in a chips screensaver overlay`,
        {
          level: 'warning',
        },
      );
    }
  }
});

interface Chip {
  key: string;
  icon: string;
  name?: string;
  state: string;
  color?: string;
}

const chips = computed<Chip[]>(() => {
  const result: Chip[] = [];
  chipConfigs.value.forEach((config, i) => {
    const entity = config?.entity ? haStore.states[config.entity] : undefined;
    if (!entity) return;
    if (!evaluateVisibility(config.visibility, haStore.states)) return;
    const ctx: PropResolveContext = {
      state: entity.state,
      attributes: entity.attributes,
      entity: (id) => haStore.states[id] ?? NULL_ENTITY,
      states: haStore.states,
    };
    const resolve = (value: unknown) => resolveWidgetProp(value, ctx)?.trim() || undefined;

    const attrIcon = entity.attributes.icon;
    const unit = entity.attributes.unit_of_measurement;
    const defaultState = roundToDecimals(formatEntityState(entity) ?? '', config.decimals);
    result.push({
      key: `${i}:${config.entity}`,
      icon: resolve(config.icon) ?? (attrIcon ? attrIcon.replace(':', '-') : getEntityIcon(entity)),
      name: props.mode === 'compact' ? undefined : resolve(config.name),
      state: resolve(config.state) ?? (unit ? `${defaultState} ${unit}` : defaultState),
      color: resolve(config.color),
    });
  });
  return result;
});
</script>

<style lang="scss" scoped>
.screensaver-chips {
  display: flex;
  flex-wrap: wrap;
  // Wrap towards the region's own edge (see the region styles in ScreensaverOverlay).
  justify-content: var(--region-justify, flex-start);
  gap: 8px;
  max-width: 100%;
  color: #fff;
  pointer-events: none;
  user-select: none;

  &__chip {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 6px 14px 6px 10px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(6px);
    font-size: 1.05rem;
    line-height: 1.2;
    white-space: nowrap;
  }

  &__icon {
    font-size: 1.4rem;
  }

  &__name {
    opacity: 0.75;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__state {
    font-weight: 500;
  }

  &--compact {
    gap: 6px;

    .screensaver-chips__chip {
      gap: 6px;
      padding: 3px 10px 3px 7px;
      font-size: 0.9rem;
    }

    .screensaver-chips__icon {
      font-size: 1.1rem;
    }
  }
}
</style>
