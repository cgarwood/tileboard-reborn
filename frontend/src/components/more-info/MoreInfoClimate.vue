<template>
  <div class="more-info-climate">
    <div class="more-info-climate__temps">
      <div class="more-info-climate__current">
        <div class="more-info-climate__current-label">Current</div>
        <div class="more-info-climate__current-value">
          {{ current != null ? current.toFixed(1) : '—'
          }}<span class="more-info-climate__unit">{{ unit }}</span>
        </div>
      </div>
      <div
        v-if="action"
        class="more-info-climate__action-chip"
        :style="{ color: `var(--climate-${action}-color, var(--climate-action-color))` }"
      >
        <q-icon :name="hvacActionIcon(action)" size="14px" />
        {{ climateLabel(action) }}
      </div>
    </div>

    <q-separator dark />

    <div class="more-info-climate__section">
      <div class="more-info-climate__section-label">Mode</div>
      <div class="more-info-climate__hvac-modes">
        <q-btn
          v-for="m in modes"
          :key="m"
          flat
          dense
          :icon="hvacModeIcon(m)"
          :label="climateLabel(m)"
          class="more-info-climate__mode-btn"
          :class="{ 'more-info-climate__mode-btn--active': mode === m }"
          @click="setHvacMode(m)"
        />
      </div>
    </div>

    <template v-if="hasTarget && mode !== 'off'">
      <q-separator dark />

      <div class="more-info-climate__section">
        <div class="more-info-climate__section-label">Set Temperature</div>
        <div
          v-for="setpoint in setpoints"
          :key="setpoint.key"
          class="more-info-climate__setpoint-control"
        >
          <q-btn flat round icon="mdi-minus" @click="setpoint.adjust(-step)" />
          <div class="more-info-climate__setpoint">
            <div v-if="setpoint.label" class="more-info-climate__setpoint-label">
              {{ setpoint.label }}
            </div>
            {{ formatSetpoint(setpoint.value)
            }}<span class="more-info-climate__unit">{{ unit }}</span>
          </div>
          <q-btn flat round icon="mdi-plus" @click="setpoint.adjust(step)" />
        </div>
      </div>
    </template>

    <template v-if="fanModes.length > 1 && mode !== 'off'">
      <q-separator dark />

      <div class="more-info-climate__section">
        <div class="more-info-climate__section-label">Fan</div>
        <div class="more-info-climate__fan-modes">
          <q-btn
            v-for="m in fanModes"
            :key="m"
            flat
            dense
            :icon="fanModeIcon(m)"
            :label="climateLabel(m)"
            class="more-info-climate__mode-btn"
            :class="{ 'more-info-climate__mode-btn--active': fanMode === m }"
            @click="setFanMode(m)"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useClimate } from '../../composables/useClimate';
import { climateLabel, fanModeIcon, hvacActionIcon, hvacModeIcon } from '../../utils/climate';

const props = defineProps<{ entityId: string }>();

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
} = useClimate(() => props.entityId);

/** One control for a single target; two in range mode: heat to (low), cool to (high). */
const setpoints = computed(() =>
  isRangeMode.value
    ? [
        {
          key: 'low',
          label: 'Heat to',
          value: targetLow.value,
          adjust: (d: number) => adjustRange('low', d),
        },
        {
          key: 'high',
          label: 'Cool to',
          value: targetHigh.value,
          adjust: (d: number) => adjustRange('high', d),
        },
      ]
    : [{ key: 'target', label: null, value: target.value, adjust: adjustTarget }],
);
</script>

<style lang="scss" scoped>
.more-info-climate {
  padding: 8px 0;

  &__temps {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
  }

  &__current-label {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.5);
    margin-bottom: 4px;
  }

  &__current-value {
    font-size: 2.8rem;
    font-weight: 300;
    color: var(--text-light);
    line-height: 1;
  }

  &__unit {
    font-size: 1.2rem;
    font-weight: 400;
  }

  &__action-chip {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.85rem;
    font-weight: 500;
    text-transform: capitalize;
  }

  &__section {
    padding: 16px 20px;
  }

  &__section-label {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.5);
    margin-bottom: 12px;
  }

  &__hvac-modes,
  &__fan-modes {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__mode-btn {
    color: rgba(255, 255, 255, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 20px;
    padding: 4px 12px;
    font-size: 0.8rem;
    text-transform: capitalize;

    &--active {
      color: white;
      border-color: rgba(255, 255, 255, 0.6);
      background: rgba(255, 255, 255, 0.12);
    }
  }

  &__setpoint-control {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 24px;

    & + & {
      margin-top: 12px;
    }
  }

  &__setpoint {
    font-size: 2.4rem;
    font-weight: 300;
    color: var(--text-light);
    min-width: 120px;
    text-align: center;
  }

  &__setpoint-label {
    font-size: 0.75rem;
    font-weight: 400;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.5);
  }
}
</style>
