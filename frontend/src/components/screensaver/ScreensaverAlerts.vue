<template>
  <div v-if="weatherStore.alerts.length" class="screensaver-alerts">
    <q-badge
      v-for="alert in weatherStore.alerts"
      :key="alert.id"
      class="weather-alert-badge screensaver-alerts__badge"
      :class="alertClass(alert.event)"
      @click.stop="selectedAlert = alert"
      >{{ alert.event }}</q-badge
    >
    <WeatherAlertDialog v-if="selectedAlert" :alert="selectedAlert" @hide="selectedAlert = null" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useWeatherAlertsStore } from '../../stores/weather-alerts';
import WeatherAlertDialog from '../dialogs/WeatherAlertDialog.vue';
import type { WeatherAlert } from '../../types/weather-alerts';
import type { OverlayMode, ScreensaverOverlayConfig } from '../../types/screensaver';

// No compact mode: shown full.
defineProps<{ config: ScreensaverOverlayConfig; mode: OverlayMode }>();

const weatherStore = useWeatherAlertsStore();
const selectedAlert = ref<WeatherAlert | null>(null);

function alertClass(event: string) {
  return event.toLowerCase().replace(/\s+/g, '-');
}
</script>

<style lang="scss" scoped>
.screensaver-alerts {
  display: flex;
  flex-direction: row;
  gap: 16px;
  user-select: none;

  &__badge {
    font-size: 1.1em;
    font-weight: 600;
    padding: 4px 12px;
    text-shadow: 1px 1px 1px rgba(0, 0, 0, 1);
    // Overlay regions let taps through to the slides; the badges handle their own.
    pointer-events: auto;
    cursor: pointer;
  }
}
</style>
