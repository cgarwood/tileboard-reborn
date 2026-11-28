/**
 * The Home Assistant Companion app's notification `data` block (actions, tag, …) and the
 * `mobile_app_notification_action` event it fires when an action is pressed. This is the only
 * place that knows the Companion app's field names.
 * See https://companion.home-assistant.io/docs/notifications/actionable-notifications
 */

/** One button on a notification. */
export interface NotificationAction {
  /** ID sent back to HA as the event's `action`. `URI` opens `uri` without sending an event. */
  action: string;
  title: string;
  uri?: string | undefined;
  destructive?: boolean | undefined;
  authenticationRequired?: boolean | undefined;
  /** `behavior: textInput`: asks for text, sent back as `reply_text` */
  textInput?: boolean | undefined;
  textInputButtonTitle?: string | undefined;
  textInputPlaceholder?: string | undefined;
}

export type CompanionLevel = 'warning' | 'critical';

export interface CompanionFields {
  actions: NotificationAction[];
  tag?: string | undefined;
  /** What tapping the notification itself opens (`clickAction`, or iOS `url`). */
  clickAction?: string | undefined;
  icon?: string | undefined;
  /** Seconds before it's dismissed (`timeout`). */
  timeout?: number | undefined;
  /** Stays up until acted on (`sticky` / `persistent`). */
  sticky: boolean;
  /** From iOS `push.interruption-level`. */
  level?: CompanionLevel | undefined;
  /** Android's spoken text, sent with `message: TTS`. */
  ttsText?: string | undefined;
}

/** `message` that removes the notification with the given `tag` instead of showing one. */
export const CLEAR_NOTIFICATION = 'clear_notification';
/** `message` that tells the Android Companion app to speak `data.tts_text` instead of showing it. */
export const TTS_MESSAGE = 'TTS';
/** Event the Companion app fires when an action is pressed. TileBoard fires the same one. */
export const NOTIFICATION_ACTION_EVENT = 'mobile_app_notification_action';
/** Action ID that opens `uri` rather than sending an event. */
export const URI_ACTION = 'URI';

const str = (v: unknown) =>
  typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined;
const bool = (v: unknown) => v === true || v === 'true';

/** `mdi:foo` (HA style) or `mdi-foo` (TileBoard style) → `mdi-foo`. Other icon sets are ignored. */
export function normalizeIcon(value: unknown): string | undefined {
  const icon = str(value);
  if (!icon) return undefined;
  if (icon.startsWith('mdi:')) return `mdi-${icon.slice(4)}`;
  return icon.startsWith('mdi-') ? icon : undefined;
}

function parseAction(raw: unknown): NotificationAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const action = str(a.action);
  if (!action) return null;
  const uri = str(a.uri);
  if (action === URI_ACTION && !uri) return null;
  return {
    action,
    title: str(a.title) ?? action,
    uri,
    destructive: bool(a.destructive) || undefined,
    authenticationRequired: bool(a.authenticationRequired) || undefined,
    textInput: a.behavior === 'textInput' || undefined,
    textInputButtonTitle: str(a.textInputButtonTitle),
    textInputPlaceholder: str(a.textInputPlaceholder),
  };
}

/** Reads the Companion app fields from a notification's `data` block. Unknown fields are ignored. */
export function parseCompanionData(data: unknown): CompanionFields {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const actions = Array.isArray(d.actions)
    ? d.actions.map(parseAction).filter((a): a is NotificationAction => a !== null)
    : [];
  const timeout = Number(d.timeout);
  const push = d.push && typeof d.push === 'object' ? (d.push as Record<string, unknown>) : {};
  const interruption = push['interruption-level'];
  return {
    actions,
    tag: str(d.tag),
    clickAction: str(d.clickAction) ?? str(d.url),
    icon: normalizeIcon(d.notification_icon),
    timeout: timeout > 0 ? timeout : undefined,
    sticky: bool(d.sticky) || bool(d.persistent),
    level:
      interruption === 'critical'
        ? 'critical'
        : interruption === 'time-sensitive'
          ? 'warning'
          : undefined,
    ttsText: str(d.tts_text),
  };
}

/** What a URI points at: an entity's more-info, a TileBoard page, or a web address. */
export type UriTarget =
  | { kind: 'entity'; entityId: string }
  | { kind: 'page'; pageId: string }
  | { kind: 'url'; url: string }
  | { kind: 'unsupported'; uri: string };

export function parseUri(uri: string): UriTarget {
  if (uri.startsWith('entityId:')) return { kind: 'entity', entityId: uri.slice(9).trim() };
  if (/^https?:\/\//i.test(uri)) return { kind: 'url', url: uri };
  // Home Assistant frontend paths mean nothing here
  if (uri.startsWith('/lovelace') || uri.startsWith('/dashboard-')) {
    return { kind: 'unsupported', uri };
  }
  const page = uri.replace(/^#?\/+/, '').replace(/\/+$/, '');
  if (page && !page.includes('/') && !page.includes(':')) return { kind: 'page', pageId: page };
  return { kind: 'unsupported', uri };
}

interface ResponseSource {
  message: string;
  title?: string | undefined;
  tag?: string | undefined;
  actions?: NotificationAction[] | undefined;
}

/**
 * Event data for `mobile_app_notification_action`, shaped like the Companion app's: the pressed
 * `action`, `reply_text`, the notification's message/title/tag and `action_N_key`/`_title`/`_uri`,
 * plus `sourceDeviceID`/`sourceDeviceName` (as iOS sends) and `source: tileboard`.
 */
export function buildActionEvent(
  n: ResponseSource,
  action: NotificationAction,
  device: { id: string; name: string },
  replyText?: string,
): Record<string, unknown> {
  const data: Record<string, unknown> = {
    action: action.action,
    message: n.message,
    source: 'tileboard',
    sourceDeviceID: device.id,
    sourceDeviceName: device.name,
  };
  if (n.title) data.title = n.title;
  if (n.tag) data.tag = n.tag;
  if (replyText !== undefined) data.reply_text = replyText;
  n.actions?.forEach((a, i) => {
    data[`action_${i + 1}_key`] = a.action;
    data[`action_${i + 1}_title`] = a.title;
    if (a.uri) data[`action_${i + 1}_uri`] = a.uri;
  });
  return data;
}
