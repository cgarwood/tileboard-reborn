import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref, watch, type WatchHandle } from 'vue';
import type { WeatherAlertConfig } from '../types/config';
import type { WeatherAlert } from '../types/weather-alerts';
import { useHomeAssistantStore } from './home-assistant';

export const useWeatherAlertsStore = defineStore('weatherAlerts', () => {
  const alerts = ref<WeatherAlert[]>([]);

  let stopWatch: WatchHandle | null = null;
  let lastJson = '[]';

  // Called on every config load. Replaces the previous watcher, so reloads don't stack them, and
  // clears the alerts when the new config has no weather_alerts.
  function initialize(config: WeatherAlertConfig | undefined) {
    stopWatch?.();
    stopWatch = null;
    if (!config) {
      setAlerts([]);
      return;
    }
    const haStore = useHomeAssistantStore();
    stopWatch = watch(
      () => haStore.states[config.entity]?.attributes.alerts as HaAlert[] | undefined,
      (raw) => setAlerts((raw ?? []).map(haAlertToAlert)),
      { immediate: true },
    );
  }

  // Only replace the array when the alerts actually changed: the sensor's attributes object is new
  // on every update, and a new array resets the footer carousel to the first alert.
  function setAlerts(next: WeatherAlert[]) {
    const json = JSON.stringify(next);
    if (json === lastJson) return;
    lastJson = json;
    alerts.value = next;
  }

  const weatherAlertIconMap: Record<string, string> = {
    'Tornado Warning': 'mdi-weather-tornado',
    'Tornado Watch': 'mdi-weather-tornado',
    'Severe Thunderstorm Warning': 'mdi-weather-lightning',
    'Severe Thunderstorm Watch': 'mdi-weather-lightning',
    'Flood Warning': 'mdi-home-flood',
    'Flash Flood Warning': 'mdi-home-flood',
    'Flood Watch': 'mdi-home-flood',
    'Flash Flood Watch': 'mdi-home-flood',
    'Air Quality Alert': 'mdi-air-filter',
    'Winter Storm Watch': 'mdi-weather-snowy',
    'Winter Storm Warning': 'mdi-weather-snowy',
    'Winter Weather Advisory': 'mdi-weather-snowy',
    'Blizzard Warning': 'mdi-weather-snowy-heavy',
    'Blizzard Watch': 'mdi-weather-snowy-heavy',
    'Wind Chill Advisory': 'mdi-snowflake-thermometer',
    'Wind Chill Warning': 'mdi-snowflake-thermometer',
    'Heat Advisory': 'mdi-sun-thermometer',
    'Excessive Heat Warning': 'mdi-sun-thermometer',
    'Excessive Heat Watch': 'mdi-sun-thermometer',
  };

  return { alerts, weatherAlertIconMap, initialize };
});

// HA weatheralerts sensor attribute shape
interface HaAlert {
  id: string;
  event: string;
  NWSheadline: string | null;
  description: string | null;
  instruction: string | null;
  severity: string;
  urgency: string;
  certainty: string;
  status: string;
  messageType: string;
  area: string;
  sent: string;
  effective: string;
  onset: string | null;
  expires: string;
  ends: string | null;
  senderName: string;
}

function haAlertToAlert(a: HaAlert): WeatherAlert {
  return {
    id: a.id,
    event: a.event,
    headline: a.NWSheadline,
    description: a.description,
    instruction: a.instruction,
    severity: a.severity,
    urgency: a.urgency,
    certainty: a.certainty,
    status: a.status,
    messageType: a.messageType,
    areaDesc: a.area,
    sent: a.sent,
    effective: a.effective,
    onset: a.onset,
    expires: a.expires,
    ends: a.ends,
    senderName: a.senderName,
  };
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useWeatherAlertsStore, import.meta.hot));
}
