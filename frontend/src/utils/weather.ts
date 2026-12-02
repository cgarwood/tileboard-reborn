import type { HassEntity } from 'home-assistant-js-websocket';
import { WeatherEntityFeature } from '../types/weather';
import type { ForecastType, WeatherForecast } from '../types/weather';
import { localDateStr } from './formatters';

function features(entity: HassEntity | null | undefined): number {
  return entity?.attributes.supported_features ?? 0;
}

export function weatherSupportsHourly(entity: HassEntity | null | undefined): boolean {
  return (features(entity) & WeatherEntityFeature.FORECAST_HOURLY) !== 0;
}

/** The day-by-day forecast the entity offers: `daily`, else `twice_daily`, else none. */
export function weatherDailyType(entity: HassEntity | null | undefined): ForecastType | null {
  const f = features(entity);
  if (f & WeatherEntityFeature.FORECAST_DAILY) return 'daily';
  if (f & WeatherEntityFeature.FORECAST_TWICE_DAILY) return 'twice_daily';
  return null;
}

/**
 * Today's high and low from a daily or twice-daily forecast. Twice-daily forecasts give the
 * high as the first daytime entry's temperature and the low as the first night's.
 */
export function todayHighLow(
  forecasts: WeatherForecast[] | null | undefined,
  type: ForecastType | null,
): { high: number | null; low: number | null } {
  if (!forecasts?.length) return { high: null, low: null };
  if (type === 'twice_daily') {
    return {
      high: forecasts.find((f) => f.is_daytime !== false)?.temperature ?? null,
      low: forecasts.find((f) => f.is_daytime === false)?.temperature ?? null,
    };
  }
  return { high: forecasts[0]?.temperature ?? null, low: forecasts[0]?.templow ?? null };
}

export interface ForecastDay {
  /** The first entry's `datetime`, for naming the day. */
  datetime: string;
  high: number | null;
  low: number | null;
  condition: string;
  precipProb: number | null;
}

const round = (n: number | undefined) => (n != null ? Math.round(n) : null);

/**
 * One entry per day, temperatures rounded. Twice-daily entries are merged by local date: the
 * daytime entry gives the condition, high and precipitation, the night entry the low.
 */
export function forecastDays(forecasts: WeatherForecast[], type: ForecastType): ForecastDay[] {
  if (type !== 'twice_daily') {
    return forecasts.map((f) => ({
      datetime: f.datetime,
      high: round(f.temperature),
      low: round(f.templow),
      condition: f.condition,
      precipProb: f.precipitation_probability ?? null,
    }));
  }
  const days = new Map<string, ForecastDay>();
  for (const f of forecasts) {
    const date = localDateStr(new Date(f.datetime));
    let day = days.get(date);
    if (!day) {
      day = { datetime: f.datetime, high: null, low: null, condition: '', precipProb: null };
      days.set(date, day);
    }
    if (f.is_daytime !== false) {
      day.condition = f.condition;
      day.high = round(f.temperature);
      day.precipProb = f.precipitation_probability ?? null;
    } else {
      day.low = round(f.temperature);
    }
  }
  return Array.from(days.values());
}

export type WeatherDetailKey =
  | 'humidity'
  | 'wind'
  | 'dew_point'
  | 'visibility'
  | 'pressure'
  | 'precipitation';

export interface WeatherDetail {
  key: WeatherDetailKey;
  label: string;
  icon: string;
  value: string;
}

const withUnit = (value: unknown, unit: unknown) =>
  typeof unit === 'string' && unit ? `${String(value)} ${unit}` : String(value);

const DETAILS: Record<
  WeatherDetailKey,
  {
    label: string;
    icon: string;
    attr: string;
    format: (v: number, a: Record<string, unknown>) => string;
  }
> = {
  humidity: {
    label: 'Humidity',
    icon: 'mdi-water-percent',
    attr: 'humidity',
    format: (v) => `${v}%`,
  },
  wind: {
    label: 'Wind',
    icon: 'mdi-weather-windy',
    attr: 'wind_speed',
    format: (v, a) => withUnit(v, a.wind_speed_unit),
  },
  dew_point: {
    label: 'Dew Point',
    icon: 'mdi-thermometer-water',
    attr: 'dew_point',
    format: (v) => `${Math.round(v)}°`,
  },
  visibility: {
    label: 'Visibility',
    icon: 'mdi-eye-outline',
    attr: 'visibility',
    format: (v, a) => withUnit(v, a.visibility_unit),
  },
  pressure: {
    label: 'Pressure',
    icon: 'mdi-gauge',
    attr: 'pressure',
    format: (v, a) => withUnit(Math.round(v), a.pressure_unit),
  },
  precipitation: {
    label: 'Precipitation',
    icon: 'mdi-umbrella',
    attr: 'precipitation',
    format: (v, a) => withUnit(v, a.precipitation_unit),
  },
};

export const DEFAULT_WEATHER_DETAILS: readonly WeatherDetailKey[] = [
  'humidity',
  'wind',
  'dew_point',
  'visibility',
  'pressure',
];

/** The entity's current readings that are present, formatted with their units, in `keys` order. */
export function weatherDetails(
  entity: HassEntity | null | undefined,
  keys: readonly WeatherDetailKey[] = DEFAULT_WEATHER_DETAILS,
): WeatherDetail[] {
  const attrs = entity?.attributes;
  if (!attrs) return [];
  const result: WeatherDetail[] = [];
  for (const key of keys) {
    const def = DETAILS[key];
    const value = attrs[def.attr] as number | null | undefined;
    if (value == null) continue;
    result.push({ key, label: def.label, icon: def.icon, value: def.format(value, attrs) });
  }
  return result;
}
