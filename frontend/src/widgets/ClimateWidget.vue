<template>
  <BaseWidget :widget="widget" :style="activeBackgroundStyle">
    <q-card-section class="widget-body q-pa-sm climate-widget" :class="`climate-widget--${layout}`">
      <div class="climate-widget__status">
        <q-icon class="climate-widget__mode-icon" :name="hvacModeIcon(mode)" />
        <div class="climate-widget__current">
          <span class="climate-widget__temp">{{
            current != null ? Math.round(current) : '—'
          }}</span>
          <span class="climate-widget__unit">{{ unit }}</span>
        </div>
      </div>

      <!-- Compact: setpoint display only, no interactive controls -->
      <div v-if="layout === 'compact'" class="climate-widget__setpoint-compact">
        <template v-if="isRangeMode">
          {{ formatSetpoint(targetLow) }}°–{{ formatSetpoint(targetHigh) }}°
        </template>
        <template v-else>{{ formatSetpoint(target) }}°</template>
      </div>

      <!-- Non-compact: interactive controls -->
      <div v-else class="climate-widget__controls">
        <div v-if="features.setpoint && hasTarget" class="climate-widget__setpoint">
          <div
            v-for="setpoint in setpoints"
            :key="setpoint.key"
            class="climate-widget__setpoint-group"
          >
            <q-btn
              flat
              dense
              round
              icon="mdi-minus"
              size="xs"
              color="white"
              @click.stop="setpoint.adjust(-step)"
            />
            <span class="climate-widget__setpoint-val">
              {{ formatSetpoint(setpoint.value) }}°<q-icon
                v-if="setpoint.icon"
                :name="setpoint.icon"
                size="11px"
                class="q-ml-xs"
              />
            </span>
            <q-btn
              flat
              dense
              round
              icon="mdi-plus"
              size="xs"
              color="white"
              @click.stop="setpoint.adjust(step)"
            />
          </div>
        </div>

        <div v-if="features.mode && modes.length" class="climate-widget__modes">
          <q-btn
            v-for="m in modes"
            :key="m"
            flat
            dense
            round
            :icon="hvacModeIcon(m)"
            :color="mode === m ? 'white' : 'grey-6'"
            size="sm"
            @click.stop="withUnlock(() => setHvacMode(m))"
          >
            <q-tooltip>{{ climateLabel(m) }}</q-tooltip>
          </q-btn>
        </div>

        <div v-if="features.fan_mode && fanModes.length" class="climate-widget__fan">
          <q-btn
            v-for="m in fanModes"
            :key="m"
            flat
            dense
            round
            :icon="fanModeIcon(m)"
            :color="fanMode === m ? 'white' : 'grey-6'"
            size="sm"
            @click.stop="withUnlock(() => setFanMode(m))"
          >
            <q-tooltip>{{ climateLabel(m) }}</q-tooltip>
          </q-btn>
        </div>
      </div>

      <div
        v-if="stateBadge && layout !== 'compact'"
        class="state-badge"
        :class="{ 'state-badge--restricted': isLocked }"
      >
        {{ stateBadge }}
      </div>
      <div class="label-group">
        <div v-if="subtitle && layout !== 'compact'" class="subtitle">{{ subtitle }}</div>
        <div class="title ellipsis">{{ title }}</div>
      </div>
    </q-card-section>
  </BaseWidget>
</template>

<script lang="ts">
import { registerWidgetDefaults } from '../utils/widgetRegistry';
registerWidgetDefaults('climate', { width: 4, height: 2 });
</script>

<script setup lang="ts">
import { computed } from 'vue';
import BaseWidget from '../components/BaseWidget.vue';
import { useWidget } from '../composables/useWidget';
import { useRestriction } from '../composables/useRestriction';
import { useClimate } from '../composables/useClimate';
import { climateLabel, fanModeIcon, hvacModeIcon } from '../utils/climate';
import { getWidgetDefaults } from '../utils/widgetRegistry';
import type { Widget } from '../types/widgets';

interface ClimateFeatures {
  mode?: boolean;
  setpoint?: boolean;
  fan_mode?: boolean;
}

const props = defineProps<{ widget: Widget }>();

const { title, subtitle, background, stateBadge } = useWidget(() => props.widget);
const { withUnlock, isLocked } = useRestriction(() => props.widget);

const {
  mode,
  action,
  modes,
  fanMode,
  fanModes,
  unit,
  step,
  current,
  target,
  targetLow,
  targetHigh,
  isRangeMode,
  hasTarget,
  formatSetpoint,
  setHvacMode,
  setFanMode,
  adjustTarget,
  adjustRange,
} = useClimate(() => props.widget.entity);

const layout = computed(() => {
  const defaults = getWidgetDefaults('climate');
  const w = props.widget.grid?.width ?? defaults.width ?? 4;
  const h = props.widget.grid?.height ?? defaults.height ?? 2;
  if (w <= 3 && h <= 3) return 'compact';
  if (h >= 4) return 'vertical';
  return 'wide';
});

const features = computed<Required<ClimateFeatures>>(() => {
  const f = props.widget.features as ClimateFeatures | undefined;
  return {
    mode: f?.mode !== false,
    setpoint: f?.setpoint !== false,
    fan_mode: f?.fan_mode === true,
  };
});

/** One +/− control for a single target; two in range mode: heat to (low), cool to (high). */
const setpoints = computed(() =>
  isRangeMode.value
    ? [
        {
          key: 'low',
          value: targetLow.value,
          icon: 'mdi-fire',
          adjust: (d: number) => withUnlock(() => adjustRange('low', d)),
        },
        {
          key: 'high',
          value: targetHigh.value,
          icon: 'mdi-snowflake',
          adjust: (d: number) => withUnlock(() => adjustRange('high', d)),
        },
      ]
    : [
        {
          key: 'target',
          value: target.value,
          icon: null,
          adjust: (d: number) => withUnlock(() => adjustTarget(d)),
        },
      ],
);

const activeBackgroundStyle = computed(() => {
  if (background.value) return { background: background.value };
  if (action.value === 'heating') return { background: 'var(--climate-heating-background)' };
  if (action.value === 'cooling') return { background: 'var(--climate-cooling-background)' };
  return { background: 'var(--climate-widget-background)' };
});
</script>

<style lang="scss">
.widget-climate {
  background: var(--climate-widget-background);
  color: var(--text-light);
}
</style>

<style lang="scss" scoped>
.climate-widget {
  color: var(--text-light);

  &__mode-icon {
    font-size: 2rem;
    opacity: 0.9;
    flex-shrink: 0;
  }

  &__status {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__current {
    display: flex;
    align-items: flex-start;
    line-height: 1;
  }

  &__temp {
    font-size: 2.5rem;
    font-weight: 400;
    line-height: 1;
    color: var(--text-light);
  }

  &__unit {
    font-size: 1rem;
    margin-top: 0.2em;
    margin-left: 0.1em;
    color: var(--text-light);
  }

  &__controls {
    display: flex;
    flex-direction: column;
    gap: 4px;
    justify-content: center;
  }

  &__setpoint {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__setpoint-group {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  &__setpoint-val {
    font-size: 1rem;
    font-weight: 500;
    min-width: 3em;
    text-align: center;
    color: var(--text-light);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__setpoint-compact {
    font-size: 0.85rem;
    opacity: 0.85;
    text-align: center;
    color: var(--text-light);
  }

  &__modes,
  &__fan {
    display: flex;
    flex-wrap: wrap;
    gap: 0;
  }

  // Wide: status left, controls right
  &--wide {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    padding-bottom: 1.8rem;

    .climate-widget__controls {
      margin-left: auto;
      align-items: flex-end;
    }
  }

  // Vertical: everything stacked, centered
  &--vertical {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding-bottom: 1.8rem;

    .climate-widget__status {
      flex-direction: column;
    }

    .climate-widget__mode-icon {
      font-size: 3rem;
    }

    .climate-widget__temp {
      font-size: 3rem;
    }

    .climate-widget__controls {
      align-items: center;
    }

    .climate-widget__modes,
    .climate-widget__fan {
      justify-content: center;
    }
  }

  // Compact: mode icon as watermark, temp centered
  &--compact {
    .climate-widget__mode-icon {
      position: absolute;
      bottom: -16px;
      right: -16px;
      font-size: 7rem;
      opacity: 0.12;
      pointer-events: none;
    }

    .climate-widget__status {
      position: absolute;
      inset: 0;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      padding-bottom: 1.2rem;
    }

    .climate-widget__temp {
      font-size: 2rem;
    }

    .climate-widget__setpoint-compact {
      margin-top: 2px;
    }
  }
}
</style>
