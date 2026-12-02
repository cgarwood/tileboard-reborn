<template>
  <div class="weather-slide">
    <div class="slide-header">Daily Forecast</div>
    <div class="daily-row">
      <div
        v-for="(day, i) in days"
        :key="i"
        class="day-card"
        :class="{ 'day-card--today': day.name === 'Today' }"
      >
        <div class="day-name">{{ day.name }}</div>
        <q-icon :name="day.icon" class="day-icon" />
        <div class="day-temps">
          <span class="day-high">{{ day.high != null ? `${day.high}°` : '—' }}</span>
          <span class="day-low">{{ day.low != null ? `${day.low}°` : '—' }}</span>
        </div>
        <div v-if="day.precipProb != null" class="day-precip">
          <q-icon name="mdi-water" size="0.85rem" />{{ day.precipProb }}%
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { getWeatherIcon } from '../../utils/weatherIcons';
import { forecastDays } from '../../utils/weather';
import type { ForecastType, WeatherForecast } from '../../types/weather';
import { localDateStr, weekdayFormat } from '../../utils/formatters';
import { useMinuteClock } from '../../composables/useMinuteClock';

const props = defineProps<{
  forecasts: WeatherForecast[];
  forecastType: ForecastType;
}>();

const clock = useMinuteClock();
const today = computed(() => localDateStr(clock.value));

function formatDay(datetime: string) {
  if (localDateStr(new Date(datetime)) === today.value) return 'Today';
  return weekdayFormat.format(new Date(datetime));
}

// Drop days that have passed since the last forecast push (e.g. yesterday, just after midnight).
const upcoming = computed(() =>
  props.forecasts.filter((f) => localDateStr(new Date(f.datetime)) >= today.value),
);

const days = computed(() =>
  forecastDays(upcoming.value, props.forecastType)
    .slice(0, 7)
    .map((d) => ({ ...d, name: formatDay(d.datetime), icon: getWeatherIcon(d.condition) })),
);
</script>

<style lang="scss" scoped>
@use '../../css/weather-slide';

.daily-row {
  display: flex;
  gap: 8px;
  align-items: stretch;
}

.day-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 20px 20px;
  background: rgba(255, 255, 255, 0.07);
  border-radius: 12px;
  min-width: 110px;

  &--today {
    background: rgba(255, 255, 255, 0.13);
  }
}

.day-name {
  font-size: 0.85rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  opacity: 0.65;
}

.day-icon {
  font-size: 2.4rem;
}

.day-temps {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.day-high {
  font-size: 1.35rem;
  font-weight: 500;
}

.day-low {
  font-size: 1.1rem;
  font-weight: 400;
  opacity: 0.55;
}

.day-precip {
  font-size: 0.8rem;
  opacity: 0.65;
  display: flex;
  align-items: center;
  gap: 2px;
}

// Portrait: one row per day, stacked vertically, so the week fits the narrow screen.
:root.layout--portrait {
  .daily-row {
    flex-direction: column;
    gap: 8px;
    width: min(480px, calc(100% - 32px));
  }

  .day-card {
    flex-direction: row;
    gap: 18px;
    padding: 8px 24px;
    min-width: 0;
  }

  .day-name {
    width: 4.5em;
    font-size: 0.95rem;
  }

  .day-icon {
    font-size: 2.4rem;
  }

  .day-precip {
    font-size: 0.9rem;
  }

  .day-temps {
    order: 1;
    margin-left: auto;
    flex-direction: row;
    align-items: baseline;
    gap: 12px;
  }

  .day-high {
    font-size: 1.45rem;
  }

  .day-low {
    font-size: 1.15rem;
  }
}
</style>
