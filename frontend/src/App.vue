<template>
  <!-- Hidden (still mounted) while fully covered by the screensaver, so the browser skips its
       style/layout/paint work; shown again as soon as the screensaver starts fading out. -->
  <router-view v-show="!dashboardHidden" />
  <SendspinBar v-if="sendspinStore.connected || sendspinStore.connecting" />
  <transition
    name="screensaver"
    @after-enter="dashboardHidden = true"
    @before-leave="dashboardHidden = false"
  >
    <ScreensaverOverlay v-if="screensaverStore.active" />
  </transition>
  <NotificationOverlay />
  <MoreInfoDialog
    v-if="moreInfoStore.target"
    :key="moreInfoStore.target.id"
    :widget="moreInfoStore.target.widget"
    :entity-id-override="moreInfoStore.target.entityId"
    @hide="moreInfoStore.close()"
  />
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref, watch, watchEffect, onMounted, onUnmounted } from 'vue';
import { useLayout } from './composables/useLayout';
import { useConfigStore } from './stores/config';
import { useHomeAssistantStore } from './stores/home-assistant';
import { useScreensaverStore } from './stores/screensaver';
import { useWeatherAlertsStore } from './stores/weather-alerts';
import { useSendspinStore } from './stores/sendspin';
import { describeError, useIssuesStore } from './stores/issues';
import { useActionExecutor } from './composables/useActionExecutor';
import { applyResources } from './utils/resources';
import { stripReloadParam } from './utils/forceReload';
import ScreensaverOverlay from './components/screensaver/ScreensaverOverlay.vue';
import NotificationOverlay from './components/notifications/NotificationOverlay.vue';
import { useNotificationsStore } from './stores/notifications';
import { NOTIFICATION_ACTION_EVENT } from './utils/notificationData';
import { useMoreInfoStore } from './stores/more-info';
import type { ScreensaverConfig } from './types/screensaver';
import type { WeatherAlertConfig, SendSpinConfig, EventsConfig } from './types/config';

// Only rendered when Sendspin is configured.
const SendspinBar = defineAsyncComponent(() => import('./components/sendspin/SendspinBar.vue'));
// The one more-info dialog, opened through the more-info store. Loaded on first use, which keeps
// it (and Chart.js) out of the dashboard bundle.
const MoreInfoDialog = defineAsyncComponent(
  () => import('./components/more-info/MoreInfoDialog.vue'),
);

const configStore = useConfigStore();
const haStore = useHomeAssistantStore();
const screensaverStore = useScreensaverStore();
const weatherAlertsStore = useWeatherAlertsStore();
const sendspinStore = useSendspinStore();
const notificationsStore = useNotificationsStore();
const moreInfoStore = useMoreInfoStore();
const { executeActions } = useActionExecutor();

const dashboardHidden = ref(false);

stripReloadParam();

// Global orientation classes on <html>, so any component (screensaver slides included) can
// style for the configured orientation rather than only the device's.
// Scoped styles target them as `:root.layout--portrait .foo`.
const { orientation, navPosition } = useLayout();
watchEffect(() => {
  const cl = document.documentElement.classList;
  cl.toggle('layout--portrait', orientation.value === 'portrait');
  cl.toggle('layout--landscape', orientation.value === 'landscape');
  cl.toggle('layout--nav-bottom', navPosition.value === 'bottom');
});

interface TileboardEvent {
  event_type: 'tileboard';
  data: { command: string; [key: string]: unknown };
  time_fired: string;
  origin: string;
}

let unsubTileboardEvents: (() => Promise<void>) | null = null;
let unsubNotificationActions: (() => Promise<void>) | null = null;

function handleTileboardEvent(event: TileboardEvent, eventsConfig: EventsConfig[]) {
  const { command, ...rest } = event.data;
  // Built-in: text for the next Sendspin announcement, shown in the now-playing bar.
  if (command === 'sendspin_announcement') {
    if (configStore.config?.sendspin && typeof rest.message === 'string') {
      sendspinStore.queueAnnouncement(rest.message);
    }
    return;
  }
  // Built-in: a text notification (banner, or a card for critical), see notifications store
  if (command === 'notify') {
    notificationsStore.receive(rest);
    return;
  }
  const match = eventsConfig.find((e) => e.command === command);
  if (!match) return;
  executeActions(match.action, rest);
}

watch(
  () => configStore.config,
  (config) => {
    applyResources(config?.resources, configStore.configUrl);
    if (config) {
      void haStore.connect(config.ha_url as string);
      if (config.screensaver) {
        void screensaverStore.initialize(config.screensaver as ScreensaverConfig);
      }
      if (config.weather_alerts) {
        weatherAlertsStore.initialize(config.weather_alerts as WeatherAlertConfig);
      }
      if (config.sendspin) {
        void sendspinStore.initialize(config.sendspin as SendSpinConfig);
      }
    } else {
      haStore.disconnect();
    }
  },
  { immediate: true },
);

watch(
  () => haStore.connected,
  async (connected) => {
    if (unsubTileboardEvents) {
      await unsubTileboardEvents();
      unsubTileboardEvents = null;
    }
    if (unsubNotificationActions) {
      await unsubNotificationActions();
      unsubNotificationActions = null;
    }
    if (connected && notificationsStore.enabled) void subscribeNotificationActions();
    const eventsConfig = (configStore.config?.events as EventsConfig[] | undefined) ?? [];
    // Events the config asked for itself; notifications are on by default, so they don't count
    const explicit = eventsConfig.length > 0 || !!configStore.config?.sendspin;
    if (!connected || (!explicit && !notificationsStore.enabled)) return;
    try {
      unsubTileboardEvents = await haStore.subscribeHassEvents<TileboardEvent>(
        (event) => handleTileboardEvent(event, eventsConfig),
        'tileboard',
      );
    } catch (e) {
      console.error('[Events] Failed to subscribe to tileboard events', e);
      // HA only lets admin users subscribe to custom events. Not worth a permanent warning on
      // dashboards that never asked for events and may never be sent a notification.
      if (explicit) {
        useIssuesStore().report(
          'events',
          `Couldn't subscribe to tileboard events: ${describeError(e)}`,
        );
      }
    }
  },
);

// An actionable notification answered on a phone (or another dashboard) closes it here too
async function subscribeNotificationActions() {
  try {
    unsubNotificationActions = await haStore.subscribeHassEvents<{
      data: Record<string, unknown>;
    }>((event) => notificationsStore.resolveExternal(event.data), NOTIFICATION_ACTION_EVENT);
  } catch (e) {
    // Non-admin users can't subscribe to it; the tileboard subscription reports that already
    console.warn('[Notifications] Failed to subscribe to notification actions', e);
  }
}

function onActivity() {
  screensaverStore.onActivity();
}

const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'wheel'] as const;

// Capture phase, so a control that stops propagation (e.g. a hero chip, so its card doesn't also
// react) still counts as activity
onMounted(() => {
  ACTIVITY_EVENTS.forEach((event) =>
    window.addEventListener(event, onActivity, { passive: true, capture: true }),
  );
});

onUnmounted(() => {
  ACTIVITY_EVENTS.forEach((event) =>
    window.removeEventListener(event, onActivity, { capture: true }),
  );
});
</script>

<style>
.screensaver-enter-active,
.screensaver-leave-active {
  transition: opacity 1s ease;
}

.screensaver-enter-from,
.screensaver-leave-to {
  opacity: 0;
}
</style>
