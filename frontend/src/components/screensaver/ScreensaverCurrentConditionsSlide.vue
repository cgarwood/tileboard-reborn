<template>
  <div class="weather-slide">
    <div class="slide-header">Current Conditions</div>
    <div class="current-body">
      <div class="current-main">
        <q-icon :name="icon" class="current-icon" />
        <div class="current-info">
          <div class="current-temp">
            {{ temperatureDisplay }}<span class="current-unit">{{ unit }}</span>
          </div>
          <div class="current-condition">{{ condition }}</div>
          <div v-if="todayHigh != null || todayLow != null" class="current-hl">
            <span v-if="todayHigh != null">H: {{ Math.round(todayHigh) }}°</span>
            <span v-if="todayLow != null">L: {{ Math.round(todayLow) }}°</span>
          </div>
        </div>
      </div>

      <div class="current-attrs">
        <div v-for="detail in details" :key="detail.key" class="current-attr">
          <span class="current-attr__label">{{ detail.label }}</span>
          <q-icon :name="detail.icon" size="1.4rem" />
          <span>{{ detail.value }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useWeatherEntity } from '../../composables/useWeatherEntity';

const props = defineProps<{
  entityId: string;
}>();

const { temperatureDisplay, unit, condition, icon, details, todayHigh, todayLow } =
  useWeatherEntity(() => props.entityId, { daily: true });
</script>

<style lang="scss" scoped>
@use '../../css/weather-slide';

.current-body {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 100px;
}

.current-main {
  display: flex;
  align-items: center;
  gap: 32px;
  flex-shrink: 0;
}

.current-icon {
  font-size: 9rem;
  opacity: 0.95;
}

.current-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.current-temp {
  display: flex;
  align-items: flex-start;
  font-size: 6rem;
  font-weight: 300;
  line-height: 1;
}

.current-unit {
  font-size: 2.5rem;
  font-weight: 300;
  margin-top: 0.5rem;
  margin-left: 0.25rem;
}

.current-condition {
  font-size: 1.8rem;
  font-weight: 400;
  opacity: 0.85;
}

.current-hl {
  display: flex;
  gap: 16px;
  font-size: 1.4rem;
  font-weight: 400;
  opacity: 0.7;
  margin-top: 4px;
}

.current-attrs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px 40px;
  opacity: 0.7;
}

:root.layout--portrait {
  .current-body {
    flex-direction: column;
    align-items: center;
    gap: 40px;
    max-width: calc(100% - 32px);
  }

  .current-attrs {
    flex-wrap: wrap;
    justify-content: center;
    display: flex;
    gap: 24px 32px;
  }
}

.current-attr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 1.1rem;
  font-weight: 400;

  &__label {
    font-size: 1rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    opacity: 0.5;
    white-space: nowrap;
  }
}
</style>
