<template>
  <!-- .stop: a tap here shouldn't also count as tapping the banner itself -->
  <div class="notification-actions" :class="`notification-actions--${variant}`" @click.stop>
    <div v-if="notification.resolved" class="notification-actions__resolved">
      <q-icon
        :name="notification.resolved.title === 'Cleared' ? 'mdi-close-circle-outline' : 'mdi-check'"
        size="16px"
      />
      {{ notification.resolved.title }}
      <template v-if="notification.resolved.elsewhere"> · on another device</template>
    </div>

    <form v-else-if="replying" class="notification-actions__reply" @submit.prevent="sendReply">
      <input
        ref="replyInput"
        v-model="replyText"
        class="notification-actions__input"
        :placeholder="replying.textInputPlaceholder ?? replying.title"
        enterkeyhint="send"
      />
      <q-btn
        flat
        dense
        no-caps
        icon="mdi-close"
        class="notification-actions__btn"
        aria-label="Cancel"
        @click="cancelReply"
      />
      <q-btn
        unelevated
        dense
        no-caps
        type="submit"
        icon="mdi-send"
        :label="replying.textInputButtonTitle ?? 'Send'"
        :disable="!replyText.trim()"
        class="notification-actions__btn notification-actions__btn--primary"
      />
    </form>

    <div v-else class="notification-actions__buttons">
      <q-btn
        v-for="a in notification.actions"
        :key="a.action + a.title"
        :unelevated="!!a.destructive"
        :outline="!a.destructive"
        no-caps
        :size="variant === 'card' ? 'lg' : 'md'"
        :icon="a.textInput ? 'mdi-reply' : a.action === URI_ACTION ? 'mdi-open-in-new' : undefined"
        :label="a.title"
        class="notification-actions__btn"
        :class="{ 'notification-actions__btn--destructive': a.destructive }"
        @click="press(a)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import type { TileboardNotification } from '../../stores/notifications';
import { useNotificationResponse } from '../../composables/useNotificationResponse';
import { URI_ACTION, type NotificationAction } from '../../utils/notificationData';

const props = defineProps<{
  notification: TileboardNotification;
  /** Where it's shown: the top banner, the critical card, or the history list */
  variant: 'banner' | 'card' | 'list';
}>();
/** True while a reply is being typed, so the banner can hold off timing out. */
const emit = defineEmits<{ interacting: [active: boolean] }>();

const { respond } = useNotificationResponse();

const replying = ref<NotificationAction | null>(null);
const replyText = ref('');
const replyInput = ref<HTMLInputElement | null>(null);

watch(replying, (a) => emit('interacting', !!a));

function press(a: NotificationAction) {
  if (!a.textInput) {
    respond(props.notification, a);
    return;
  }
  replying.value = a;
  replyText.value = '';
  void nextTick(() => replyInput.value?.focus());
}

function sendReply() {
  const text = replyText.value.trim();
  if (!replying.value || !text) return;
  const action = replying.value;
  replying.value = null;
  respond(props.notification, action, text);
}

function cancelReply() {
  replying.value = null;
}
</script>

<style lang="scss" scoped>
.notification-actions {
  &__buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__btn {
    font-weight: 600;
  }

  &__reply {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 8px 12px;
    border: none;
    border-radius: 8px;
    font: inherit;
    font-size: 1rem;
    background: rgba(255, 255, 255, 0.92);
    color: #111;
    outline: none;
  }

  &__resolved {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.8rem;
    opacity: 0.8;
  }

  // On the colored banner and card: white outlines, destructive is white with red text
  &--banner,
  &--card {
    .notification-actions__btn {
      color: #fff;
    }
    .notification-actions__btn--destructive,
    .notification-actions__btn--primary {
      background: #fff;
      color: var(--level-error);
    }
    .notification-actions__btn--primary {
      color: #111;
    }
  }

  &--banner {
    margin-top: 10px;
  }

  &--card {
    margin-top: 8px;
    width: 100%;

    .notification-actions__buttons {
      justify-content: center;
    }
  }

  // In the dark history dialog
  &--list {
    margin-top: 8px;

    .notification-actions__btn {
      color: rgba(255, 255, 255, 0.9);
    }
    .notification-actions__btn--destructive {
      background: var(--level-error);
      color: #fff;
    }
    .notification-actions__btn--primary {
      background: var(--level-info);
      color: #fff;
    }
  }
}
</style>
