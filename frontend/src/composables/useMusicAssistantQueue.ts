import { computed, onScopeDispose, ref, watch } from 'vue';
import { useHomeAssistantStore } from '../stores/home-assistant';

/** One `music_assistant.get_queue` media item (the parts used here). */
interface MaMediaItem {
  name?: string;
  image?: string | null;
  artists?: { name?: string }[];
  album?: { name?: string } | null;
}

interface MaQueueItem {
  name?: string;
  duration?: number | null;
  media_item?: MaMediaItem | null;
}

interface MaQueue {
  items?: number;
  current_index?: number | null;
  next_item?: MaQueueItem | null;
}

export interface UpNextItem {
  title: string;
  artist: string;
  image: string | null;
  /** Seconds, or null when unknown. */
  duration: number | null;
}

/** Entities that turned out not to be Music Assistant players; not asked again this session. */
const notMusicAssistant = new Set<string>();

/**
 * The next item in a Music Assistant player's queue, and how many items are left after the current
 * one, from `music_assistant.get_queue`. HA's queue service only gives the next item, not the whole
 * list. Refetched when the track, shuffle or repeat changes. Players from other integrations fail
 * the call once and are then left alone, giving null.
 */
export function useMusicAssistantQueue(
  entityId: () => string | null | undefined,
  enabled: () => boolean,
) {
  const haStore = useHomeAssistantStore();
  const next = ref<UpNextItem | null>(null);
  const remaining = ref<number | null>(null);

  const entity = computed(() => {
    const id = entityId();
    return id ? (haStore.states[id] ?? null) : null;
  });

  // Anything that can change what's next
  const queueKey = computed(() => {
    const e = entity.value;
    if (!e || !enabled() || !haStore.connected) return null;
    if (notMusicAssistant.has(e.entity_id)) return null;
    const a = e.attributes;
    return [e.entity_id, e.state, a.media_content_id, a.media_title, a.shuffle, a.repeat].join('|');
  });

  let timer: ReturnType<typeof setTimeout> | null = null;
  let request = 0;

  async function fetchQueue(id: string) {
    const mine = ++request;
    try {
      const result = await haStore.sendMessage<{ response?: Record<string, MaQueue> }>({
        type: 'call_service',
        domain: 'music_assistant',
        service: 'get_queue',
        target: { entity_id: id },
        return_response: true,
      });
      if (mine !== request) return;
      const queue = result.response?.[id];
      next.value = toUpNext(queue?.next_item);
      remaining.value =
        typeof queue?.items === 'number' && typeof queue.current_index === 'number'
          ? Math.max(0, queue.items - queue.current_index - 1)
          : null;
    } catch (e) {
      // HA refuses players from other integrations ("did not match any entities"), and the
      // service when MA isn't installed, with a string error code. Connection errors have numeric
      // codes and are worth retrying on the next change.
      if (typeof (e as { code?: unknown } | null)?.code === 'string') notMusicAssistant.add(id);
      if (mine !== request) return;
      next.value = null;
      remaining.value = null;
    }
  }

  watch(
    queueKey,
    (key) => {
      if (timer) clearTimeout(timer);
      const id = entityId();
      if (!key || !id) {
        request++;
        next.value = null;
        remaining.value = null;
        return;
      }
      // Track changes often arrive as a burst of attribute updates
      timer = setTimeout(() => void fetchQueue(id), 400);
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    if (timer) clearTimeout(timer);
    request++;
  });

  return { next, remaining };
}

function toUpNext(item: MaQueueItem | null | undefined): UpNextItem | null {
  if (!item) return null;
  const media = item.media_item ?? undefined;
  const title = media?.name ?? item.name;
  if (!title) return null;
  const artist = (media?.artists ?? [])
    .map((a) => a.name)
    .filter((n): n is string => !!n)
    .join(', ');
  return {
    title,
    artist,
    image: media?.image ?? null,
    duration: typeof item.duration === 'number' && item.duration > 0 ? item.duration : null,
  };
}
