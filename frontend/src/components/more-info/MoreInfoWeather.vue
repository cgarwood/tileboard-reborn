<template>
  <div class="more-info-weather">
    <div class="more-info-weather__current">
      <div class="more-info-weather__hero">
        <q-icon :name="icon" class="more-info-weather__hero-icon" />
        <div class="more-info-weather__hero-text">
          <div class="more-info-weather__temp">
            {{ temperatureDisplay }}<span class="more-info-weather__temp-unit">{{ unit }}</span>
          </div>
          <div class="more-info-weather__condition">{{ condition }}</div>
          <div v-if="todayHigh != null || todayLow != null" class="more-info-weather__hl">
            <span v-if="todayHigh != null">H: {{ Math.round(todayHigh) }}°</span>
            <span v-if="todayLow != null">L: {{ Math.round(todayLow) }}°</span>
          </div>
        </div>
      </div>

      <div class="more-info-weather__attrs">
        <div v-for="detail in details" :key="detail.key" class="more-info-weather__attr">
          <q-icon :name="detail.icon" size="1rem" />
          <span class="more-info-weather__attr-label">{{ detail.label }}</span>
          <span>{{ detail.value }}</span>
        </div>
      </div>
    </div>

    <template v-if="hasForecastTabs">
      <q-separator dark />
      <q-tabs v-model="activeTab" dense dark align="left" class="more-info-weather__tabs">
        <q-tab v-if="dailyForecastType" name="daily" label="Daily" />
        <q-tab v-if="supportsHourly" name="hourly" label="Hourly" />
      </q-tabs>
      <q-separator dark />
      <q-tab-panels v-model="activeTab" animated class="bg-transparent more-info-weather__panels">
        <q-tab-panel v-if="dailyForecastType" name="daily" class="more-info-weather__panel">
          <div class="more-info-weather__forecast-row">
            <div
              v-for="(day, i) in dailyDays"
              :key="i"
              class="more-info-weather__fc-card"
              :class="{ 'more-info-weather__fc-card--today': i === 0 }"
            >
              <div class="more-info-weather__fc-name">{{ day.name }}</div>
              <q-icon :name="day.icon" class="more-info-weather__fc-icon" />
              <div class="more-info-weather__fc-temps">
                <span class="more-info-weather__fc-high">{{
                  day.high != null ? `${day.high}°` : '—'
                }}</span>
                <span class="more-info-weather__fc-low">{{
                  day.low != null ? `${day.low}°` : '—'
                }}</span>
              </div>
              <div v-if="day.precipProb != null" class="more-info-weather__fc-precip">
                <q-icon name="mdi-water" size="0.8rem" />{{ day.precipProb }}%
              </div>
            </div>
          </div>
        </q-tab-panel>

        <q-tab-panel v-if="supportsHourly" name="hourly" class="more-info-weather__panel">
          <div class="more-info-weather__forecast-row">
            <div v-for="(hour, i) in hourlySlots" :key="i" class="more-info-weather__fc-card">
              <div class="more-info-weather__fc-name">{{ hour.time }}</div>
              <q-icon :name="hour.icon" class="more-info-weather__fc-icon" />
              <div class="more-info-weather__fc-temps">
                <span class="more-info-weather__fc-high">{{
                  hour.temp != null ? `${hour.temp}°` : '—'
                }}</span>
              </div>
              <div v-if="hour.precipProb != null" class="more-info-weather__fc-precip">
                <q-icon name="mdi-water" size="0.8rem" />{{ hour.precipProb }}%
              </div>
            </div>
          </div>
        </q-tab-panel>
      </q-tab-panels>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useWeatherEntity } from '../../composables/useWeatherEntity';
import { getWeatherIcon } from '../../utils/weatherIcons';
import { forecastDays } from '../../utils/weather';
import { hourFormat, weekdayFormat } from '../../utils/formatters';

const props = defineProps<{ entityId: string }>();

const {
  temperatureDisplay,
  unit,
  condition,
  icon,
  details,
  supportsHourly,
  dailyForecastType,
  dailyForecasts,
  hourlyForecasts,
  todayHigh,
  todayLow,
} = useWeatherEntity(() => props.entityId, { daily: true, hourly: true });

const hasForecastTabs = computed(() => dailyForecastType.value !== null || supportsHourly.value);

// Daily forecast cards
function formatDay(datetime: string, index: number) {
  if (index === 0) return 'Today';
  return weekdayFormat.format(new Date(datetime));
}

const dailyDays = computed(() => {
  const forecasts = dailyForecasts.value;
  const type = dailyForecastType.value;
  if (!forecasts?.length || !type) return [];
  return forecastDays(forecasts, type)
    .slice(0, 7)
    .map((d, i) => ({ ...d, name: formatDay(d.datetime, i), icon: getWeatherIcon(d.condition) }));
});

// Hourly forecast cards
const hourlySlots = computed(() =>
  (hourlyForecasts.value ?? []).slice(0, 12).map((f) => ({
    time: hourFormat.format(new Date(f.datetime)),
    icon: getWeatherIcon(f.condition),
    temp: f.temperature != null ? Math.round(f.temperature) : null,
    precipProb: f.precipitation_probability ?? null,
  })),
);

const activeTab = ref<string>(dailyForecastType.value !== null ? 'daily' : 'hourly');
</script>

<style lang="scss" scoped>
.more-info-weather {
  &__current {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    padding: 20px;
  }

  &__hero {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: 1;
    min-width: 0;
  }

  &__hero-icon {
    font-size: 4rem;
    opacity: 0.95;
    flex-shrink: 0;
  }

  &__temp {
    font-size: 2.6rem;
    font-weight: 300;
    line-height: 1;
    color: var(--text-light);
  }

  &__temp-unit {
    font-size: 1.2rem;
    font-weight: 400;
    margin-left: 2px;
  }

  &__condition {
    font-size: 0.9rem;
    opacity: 0.75;
    margin-top: 4px;
  }

  &__hl {
    display: flex;
    gap: 10px;
    font-size: 0.85rem;
    opacity: 0.65;
    margin-top: 4px;
  }

  &__attrs {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 7px;
    border-left: 1px solid rgba(255, 255, 255, 0.08);
    padding-left: 16px;
  }

  &__attr {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 0.82rem;
    color: rgba(255, 255, 255, 0.85);
  }

  &__attr-label {
    flex: 1;
    opacity: 0.5;
    font-size: 0.78rem;
  }

  &__tabs {
    padding: 0 8px;
  }

  &__panels {
    color: var(--text-light);
  }

  &__panel {
    padding: 16px;
  }

  &__forecast-row {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 10px;
  }

  &__fc-card {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 12px 12px;
    background: rgba(255, 255, 255, 0.07);
    border-radius: 10px;
    min-width: 70px;

    &--today {
      background: rgba(255, 255, 255, 0.13);
    }
  }

  &__fc-name {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    opacity: 0.6;
    white-space: nowrap;
  }

  &__fc-icon {
    font-size: 2rem;
  }

  &__fc-temps {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  &__fc-high {
    font-size: 1.1rem;
    font-weight: 500;
  }

  &__fc-low {
    font-size: 0.9rem;
    opacity: 0.5;
  }

  &__fc-precip {
    display: flex;
    align-items: center;
    gap: 2px;
    font-size: 0.75rem;
    opacity: 0.6;
  }
}
</style>
