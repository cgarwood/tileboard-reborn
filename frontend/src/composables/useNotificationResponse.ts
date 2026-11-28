import { computed } from 'vue';
import { useQuasar } from 'quasar';
import { useRouter } from 'vue-router';
import { useConfigStore } from '../stores/config';
import { useIssuesStore } from '../stores/issues';
import { useMoreInfoStore } from '../stores/more-info';
import { useNotificationsStore, type TileboardNotification } from '../stores/notifications';
import { useRestriction } from './useRestriction';
import { parseUri, type NotificationAction } from '../utils/notificationData';
import type { Config, NotificationsConfig } from '../types/config';
import type { Widget } from '../types/widgets';
import RestrictionConfirmDialog from '../components/dialogs/RestrictionConfirmDialog.vue';

/** Pressing a notification's actions, and tapping a notification that has a `clickAction`. */
export function useNotificationResponse() {
  const $q = useQuasar();
  const router = useRouter();
  const configStore = useConfigStore();
  const moreInfoStore = useMoreInfoStore();
  const store = useNotificationsStore();

  // A name that isn't in `restrictions` falls back to a plain confirmation
  const restrictionName = computed(() => {
    const config = configStore.config?.notifications as NotificationsConfig | false | undefined;
    const name = config ? config.restriction : undefined;
    return name && (configStore.config as Config | null)?.restrictions?.[name] ? name : undefined;
  });
  // Restrictions belong to widgets, so `notifications.restriction` gets a stand-in one
  const restrictionWidget = computed<Widget>(() => ({
    type: 'notification',
    ...(restrictionName.value ? { restriction: restrictionName.value } : {}),
  }));
  const restriction = useRestriction(() => restrictionWidget.value);

  /** `entityId:<id>` opens more-info, `/<page>` goes to a page, `http(s)://` opens the address. */
  function openUri(uri: string) {
    const target = parseUri(uri);
    if (target.kind === 'entity') moreInfoStore.open(target.entityId);
    else if (target.kind === 'page') {
      void router.push({ name: 'dashboard-page', params: { pageId: target.pageId } });
    } else if (target.kind === 'url') window.location.href = target.url;
    else {
      useIssuesStore().report('config', `Notification link "${uri}" isn't supported`, {
        detail: 'Use entityId:<entity>, /<page id> or an http(s) address.',
        level: 'warning',
        notify: true,
      });
    }
  }

  /** Runs an action, asking for the PIN or a confirmation first if it needs authentication. */
  function respond(n: TileboardNotification, action: NotificationAction, replyText?: string) {
    const run = () => {
      void store.answer(n.id, action, replyText);
      if (action.uri) openUri(action.uri);
    };
    if (!action.authenticationRequired) run();
    else if (restrictionName.value) restriction.withUnlock(run);
    else {
      $q.dialog({
        component: RestrictionConfirmDialog,
        componentProps: { message: `${action.title}?` },
      }).onOk(run);
    }
  }

  return { respond, openUri };
}
