import { computed } from 'vue';
import { useHomeAssistantStore } from '../stores/home-assistant';
import { useWeatherForecast } from './useWeatherForecast';
import { getWeatherIcon, formatWeatherState } from '../utils/weatherIcons';
import {
  DEFAULT_WEATHER_DETAILS,
  todayHighLow,
  weatherDailyType,
  weatherDetails,
  weatherSupportsHourly,
  type WeatherDetailKey,
} from '../utils/weather';

export interface WeatherEntityOptions {
  /** Subscribe to the daily (or twice-daily) forecast; needed for `todayHigh`/`todayLow`. */
  daily?: boolean;
  /** Subscribe to the hourly forecast, when the entity has one. */
  hourly?: boolean;
  /** Which readings `details` lists, in order. Defaults to `DEFAULT_WEATHER_DETAILS`. */
  details?: readonly WeatherDetailKey[];
}

/**
 * A weather entity's current conditions, plus its forecasts when asked for. Forecast
 * subscriptions are ref-counted by the store, so several callers on one entity share them.
 */
export function useWeatherEntity(
  entityId: () => string | null | undefined,
  options: WeatherEntityOptions = {},
) {
  const haStore = useHomeAssistantStore();

  const entity = computed(() => {
    const id = entityId();
    return id ? (haStore.states[id] ?? null) : null;
  });

  const temperature = computed(
    () => (entity.value?.attributes.temperature as number | null | undefined) ?? null,
  );
  /** Rounded, or an em dash when there's no reading. */
  const temperatureDisplay = computed(() =>
    temperature.value != null ? String(Math.round(temperature.value)) : '—',
  );
  /** Includes the degree sign, e.g. `°F`. */
  const unit = computed(
    () => (entity.value?.attributes.temperature_unit as string | undefined) ?? '°F',
  );
  const condition = computed(() => formatWeatherState(entity.value?.state ?? ''));
  const icon = computed(() => getWeatherIcon(entity.value?.state ?? ''));
  const details = computed(() =>
    weatherDetails(entity.value, options.details ?? DEFAULT_WEATHER_DETAILS),
  );

  const supportsHourly = computed(() => weatherSupportsHourly(entity.value));
  const dailyForecastType = computed(() => weatherDailyType(entity.value));

  const { forecasts: dailyForecasts } = useWeatherForecast(
    () => (options.daily ? (entityId() ?? undefined) : undefined),
    () => dailyForecastType.value,
  );
  const { forecasts: hourlyForecasts } = useWeatherForecast(
    () => (options.hourly && supportsHourly.value ? (entityId() ?? undefined) : undefined),
    () => 'hourly',
  );

  const today = computed(() => todayHighLow(dailyForecasts.value, dailyForecastType.value));
  const todayHigh = computed(() => today.value.high);
  const todayLow = computed(() => today.value.low);

  return {
    entity,
    temperature,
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
  };
}
