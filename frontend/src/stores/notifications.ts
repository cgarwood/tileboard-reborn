import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref, watch } from 'vue';
import { useConfigStore } from './config';
import type { NotificationsConfig } from '../types/config';
import { getTileboardId } from '../utils/tileboardId';
import { serverConfigName } from '../utils/serverConfigs';
import { useHomeAssistantStore } from './home-assistant';
import {
  CLEAR_NOTIFICATION,
  NOTIFICATION_ACTION_EVENT,
  URI_ACTION,
  buildActionEvent,
  normalizeIcon,
  parseCompanionData,
  type NotificationAction,
} from '../utils/notificationData';

export type NotificationLevel = 'info' | 'warning' | 'critical';

export interface TileboardNotification {
  id: string;
  message: string;
  title?: string | undefined;
  level: NotificationLevel;
  icon?: string | undefined;
  /** Seconds the banner stays up (info/warning only). */
  duration?: number | undefined;
  time: number;
  read: boolean;
  /** Buttons, in the Companion app's actionable-notification format. */
  actions?: NotificationAction[] | undefined;
  /** A newer notification with the same tag replaces it; `clear_notification` removes it. */
  tag?: string | undefined;
  /** URI opened by tapping the notification itself. */
  clickAction?: string | undefined;
  /** Banner stays up until someone acts on it. */
  sticky?: boolean | undefined;
  /** Set once an action was pressed here or elsewhere, or it was cleared. Disables its actions. */
  resolved?: NotificationResolution | undefined;
}

export interface NotificationResolution {
  /** Title of the action pressed, or "Cleared". */
  title: string;
  time: number;
  /** Answered on another device (a phone, or another dashboard). */
  elsewhere?: boolean | undefined;
}

const STORAGE_KEY = 'tileboard:notifications';
const MAX_HISTORY = 50;
const DEFAULT_DURATION_S = 10;
const LEVELS: NotificationLevel[] = ['info', 'warning', 'critical'];

function loadHistory(): TileboardNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as TileboardNotification[]).slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

const DEFAULT_ICONS: Record<NotificationLevel, string> = {
  info: 'mdi-information-outline',
  warning: 'mdi-alert-outline',
  critical: 'mdi-alert-octagon',
};

/** The notification's own icon, or the default for its level. */
export function notificationIcon(n: TileboardNotification): string {
  return n.icon ?? DEFAULT_ICONS[n.level];
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** Has actions that nobody has answered yet. */
export function isPending(n: TileboardNotification): boolean {
  return !!n.actions?.length && !n.resolved;
}

export const useNotificationsStore = defineStore('notifications', () => {
  const configStore = useConfigStore();
  const haStore = useHomeAssistantStore();

  /** Newest first. Saved on the tablet so a reload doesn't lose what arrived overnight. */
  const history = ref<TileboardNotification[]>(loadHistory());
  /** info/warning waiting for, or showing in, the banner. The first one is on screen. */
  const bannerQueue = ref<TileboardNotification[]>([]);
  /** critical notifications not yet dismissed. The first one is on screen. */
  const criticalQueue = ref<TileboardNotification[]>([]);

  const config = computed<NotificationsConfig | false>(() => {
    const value = configStore.config?.notifications as NotificationsConfig | false | undefined;
    return value === false ? false : (value ?? {});
  });
  const enabled = computed(() => config.value !== false);

  const banner = computed(() => bannerQueue.value[0] ?? null);
  const critical = computed(() => criticalQueue.value[0] ?? null);
  const unreadCount = computed(() => history.value.filter((n) => !n.read).length);

  watch(
    history,
    (list) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch {
        // Storage full or unavailable: history just won't survive a reload
      }
    },
    { deep: true },
  );

  /**
   * Whether `target` (absent, a name, or a list of names) includes this tablet: its server config
   * name (`config/<name>`), the config's `id`, or its TileBoard ID (shown in Device Info).
   */
  function isTargeted(target: unknown): boolean {
    if (target == null || target === '') return true;
    const targets = (Array.isArray(target) ? target : [target]).map((t) => String(t).trim());
    const configId = configStore.config?.id;
    const mine = [
      serverConfigName(configStore.configUrl),
      typeof configId === 'string' ? configId : null,
      getTileboardId(),
    ].filter(Boolean);
    return targets.some((t) => mine.includes(t));
  }

  /** Takes notifications matching `pred` out of the banner and critical queues. */
  function unqueue(pred: (n: TileboardNotification) => boolean) {
    bannerQueue.value = bannerQueue.value.filter((n) => !pred(n));
    criticalQueue.value = criticalQueue.value.filter((n) => !pred(n));
  }

  /** Handles a `notify` tileboard event. Returns false if it was ignored. */
  function receive(data: Record<string, unknown>): boolean {
    if (!enabled.value || !isTargeted(data.target)) return false;
    // The Companion app's `data` block (actions, tag, …) nested in the event data
    const companion = parseCompanionData(data.data);
    const message = str(data.message);
    const title = str(data.title);

    if (message === CLEAR_NOTIFICATION) {
      if (!companion.tag) return false;
      clearTag(companion.tag);
      return true;
    }
    if (!message && !title) return false;

    const level = LEVELS.includes(data.level as NotificationLevel)
      ? (data.level as NotificationLevel)
      : (companion.level ?? 'info');
    const duration = Number(data.duration);
    const notification: TileboardNotification = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      message: message ?? '',
      title,
      level,
      icon: normalizeIcon(data.icon) ?? str(data.icon) ?? companion.icon,
      duration: duration > 0 ? duration : companion.timeout,
      time: Date.now(),
      read: false,
      actions: companion.actions.length ? companion.actions : undefined,
      tag: companion.tag,
      clickAction: companion.clickAction,
      sticky: companion.sticky || undefined,
    };

    // Like on a phone, a notification with the same tag replaces the old one
    let older = history.value;
    if (notification.tag) {
      const tag = notification.tag;
      unqueue((n) => n.tag === tag);
      older = older.filter((n) => n.tag !== tag);
    }
    history.value = [notification, ...older].slice(0, MAX_HISTORY);
    if (level === 'critical') criticalQueue.value.push(notification);
    else bannerQueue.value.push(notification);
    return true;
  }

  /** `clear_notification`: takes it off the screen and closes its actions. */
  function clearTag(tag: string) {
    unqueue((n) => n.tag === tag);
    for (const n of history.value) {
      if (n.tag !== tag) continue;
      n.read = true;
      if (n.actions?.length && !n.resolved) n.resolved = { title: 'Cleared', time: Date.now() };
    }
  }

  /** How this dashboard identifies itself in `mobile_app_notification_action` events. */
  function device() {
    const configId = configStore.config?.id;
    return {
      id: getTileboardId(),
      name:
        (typeof configId === 'string' && configId) ||
        serverConfigName(configStore.configUrl) ||
        'TileBoard',
    };
  }

  /**
   * An action was pressed on this dashboard: closes the notification and, unless it's a `URI`
   * action, fires `mobile_app_notification_action` like the Companion app does. Opening a URI
   * and asking for a PIN are left to the caller.
   */
  async function answer(id: string, action: NotificationAction, replyText?: string) {
    const n = history.value.find((h) => h.id === id);
    if (!n || n.resolved) return;
    n.resolved = { title: action.title, time: Date.now() };
    n.read = true;
    unqueue((q) => q.id === id);
    if (action.action === URI_ACTION) return;
    const sent = await haStore.fireEvent(
      NOTIFICATION_ACTION_EVENT,
      buildActionEvent(n, action, device(), replyText),
    );
    // fireEvent has reported why; leave it answerable from the history list
    if (!sent) n.resolved = undefined;
  }

  /**
   * A `mobile_app_notification_action` event from HA, fired by a phone or another dashboard (or
   * echoed back from this one). Closes any notification still waiting on that action ID.
   */
  function resolveExternal(data: Record<string, unknown>) {
    const actionId = str(data.action);
    if (!actionId || actionId === URI_ACTION) return;
    const fromHere = data.source === 'tileboard' && data.sourceDeviceID === getTileboardId();
    if (fromHere) return;
    const matches = history.value.filter(
      (n) => isPending(n) && n.actions!.some((a) => a.action === actionId),
    );
    if (!matches.length) return;
    const time = Date.now();
    for (const n of matches) {
      const title = n.actions!.find((a) => a.action === actionId)!.title;
      n.resolved = { title, time, elsewhere: true };
      n.read = true;
    }
    const ids = new Set(matches.map((n) => n.id));
    unqueue((n) => ids.has(n.id));
  }

  function bannerDuration(n: TileboardNotification): number {
    const configured = config.value === false ? undefined : config.value.duration;
    return (n.duration ?? configured ?? DEFAULT_DURATION_S) * 1000;
  }

  function markRead(id: string) {
    const n = history.value.find((h) => h.id === id);
    if (n) n.read = true;
  }

  /** Takes the banner down. `seen` marks it read (it was tapped, not just timed out). */
  function hideBanner(seen: boolean) {
    const n = bannerQueue.value.shift();
    if (n && seen) markRead(n.id);
  }

  function dismissCritical() {
    const n = criticalQueue.value.shift();
    if (n) markRead(n.id);
  }

  function markAllRead() {
    for (const n of history.value) n.read = true;
  }

  function clearHistory() {
    history.value = [];
  }

  return {
    history,
    banner,
    critical,
    criticalCount: computed(() => criticalQueue.value.length),
    unreadCount,
    enabled,
    receive,
    answer,
    resolveExternal,
    bannerDuration,
    hideBanner,
    dismissCritical,
    markAllRead,
    clearHistory,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useNotificationsStore, import.meta.hot));
}
