import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref, watch } from 'vue';
import type {
  HABrowseMediaResult,
  NowPlayingSlideConfig,
  ScreensaverConfig,
  Slide,
} from '../types/screensaver';
import { useHomeAssistantStore } from './home-assistant';
import { describeError, useIssuesStore } from './issues';

const SLIDE_SPEED_DEFAULT = 7;

// Photo URLs are signed for an hour and reused for 50 minutes, so a URL handed to a slide is
// always good for at least another 10 minutes (plenty for it to load and decode).
const IMAGE_SIGN_EXPIRES_S = 3600;
const IMAGE_URL_REUSE_MS = 50 * 60 * 1000;

/** `now_playing` entries, accepting a single entry too. Entries without an entity are reported. */
function normalizeNowPlaying(raw: unknown): NowPlayingSlideConfig[] {
  if (raw == null) return [];
  const list: unknown[] = Array.isArray(raw) ? raw : [raw];
  return list.filter((entry): entry is NowPlayingSlideConfig => {
    const ok =
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as { entity?: unknown }).entity === 'string';
    if (!ok) {
      useIssuesStore().report('config', 'Each screensaver `now_playing` entry needs an `entity`', {
        level: 'warning',
      });
    }
    return ok;
  });
}

export const useScreensaverStore = defineStore('screensaver', () => {
  const active = ref(false);
  /**
   * True while the screensaver fully covers the dashboard (set by App.vue once it has faded in).
   * The dashboard stays mounted but hidden, so per-second work for it can pause.
   */
  const dashboardHidden = ref(false);
  const slides = ref<Slide[]>([]);
  const slideSpeedMs = ref(SLIDE_SPEED_DEFAULT * 1000);
  const weatherEntity = ref<string | null>(null);
  const calendars = ref<ScreensaverConfig['calendars']>([]);
  const menus = ref<ScreensaverConfig['menus']>([]);
  const customSlides = ref<NonNullable<ScreensaverConfig['custom_slides']>>([]);
  const nowPlaying = ref<NowPlayingSlideConfig[]>([]);
  const backgrounds = ref<NonNullable<ScreensaverConfig['backgrounds']>>({});
  const slideOverlays = ref<NonNullable<ScreensaverConfig['slide_overlays']>>({});
  /** The configured overlays, or null for the default set. */
  const overlays = ref<ScreensaverConfig['overlays'] | null>(null);

  let timeoutSeconds = 0;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let loadedMediaSource: string | null = null;
  let stopConnectedWatch: (() => void) | null = null;
  /** Signed URLs by media content ID (see imageUrl()). */
  const imageUrls = new Map<string, { url: Promise<string>; reuseUntil: number }>();

  async function initialize(config: ScreensaverConfig) {
    timeoutSeconds = config.timeout;
    slideSpeedMs.value = (config.slide_duration ?? SLIDE_SPEED_DEFAULT) * 1000;
    weatherEntity.value = config.weather_entity ?? null;
    calendars.value = config.calendars ?? [];
    menus.value = config.menus ?? [];
    customSlides.value = config.custom_slides ?? [];
    nowPlaying.value = normalizeNowPlaying(config.now_playing);
    backgrounds.value = config.backgrounds ?? {};
    slideOverlays.value = config.slide_overlays ?? {};
    overlays.value = config.overlays ?? null;

    scheduleActivation();

    // A config reload with the same album keeps the list (and the signed URLs) it already has.
    if (config.media_source === loadedMediaSource) return;
    stopConnectedWatch?.();
    stopConnectedWatch = null;
    const haStore = useHomeAssistantStore();
    if (haStore.connected) {
      await loadSlides(config);
    } else {
      stopConnectedWatch = watch(
        () => haStore.connected,
        async (connected) => {
          if (connected) {
            stopConnectedWatch?.();
            stopConnectedWatch = null;
            await loadSlides(config);
          }
        },
      );
    }
  }

  /**
   * Lists the album's photos. Only their IDs: each one is resolved and signed by imageUrl() when
   * its slide mounts, so a large album costs one request up front, not two per photo.
   */
  async function loadSlides(config: ScreensaverConfig) {
    const haStore = useHomeAssistantStore();
    loadedMediaSource = config.media_source;
    imageUrls.clear();
    try {
      const result = await haStore.sendMessage<HABrowseMediaResult>({
        type: 'media_source/browse_media',
        media_content_id: config.media_source,
      });
      slides.value = (result.children ?? [])
        .filter((child) => !child.can_expand)
        .map((child) => ({ type: 'image' as const, mediaContentId: child.media_content_id }));
    } catch (e) {
      loadedMediaSource = null;
      console.error('Screensaver: failed to load slides', e);
      useIssuesStore().report(
        'screensaver',
        `Couldn't load screensaver images: ${describeError(e)}`,
      );
    }
  }

  /**
   * A signed, loadable URL for a photo. Signatures expire, so a cached URL is only reused while it
   * has time left; after that the photo is resolved and signed again.
   */
  function imageUrl(mediaContentId: string): Promise<string> {
    const now = Date.now();
    const cached = imageUrls.get(mediaContentId);
    if (cached && cached.reuseUntil > now) return cached.url;

    for (const [id, entry] of imageUrls) if (entry.reuseUntil <= now) imageUrls.delete(id);
    const haStore = useHomeAssistantStore();
    const url = (async () => {
      const resolved = await haStore.sendMessage<{ url: string }>({
        type: 'media_source/resolve_media',
        media_content_id: mediaContentId,
      });
      return haStore.signPath(resolved.url, IMAGE_SIGN_EXPIRES_S);
    })();
    imageUrls.set(mediaContentId, { url, reuseUntil: now + IMAGE_URL_REUSE_MS });
    // A failed request isn't cached, so the next attempt asks again.
    url.catch(() => {
      if (imageUrls.get(mediaContentId)?.url === url) imageUrls.delete(mediaContentId);
    });
    return url;
  }

  /** Drops a photo's cached URL, e.g. after it failed to load. */
  function forgetImageUrl(mediaContentId: string) {
    imageUrls.delete(mediaContentId);
  }

  function scheduleActivation() {
    if (timerId) clearTimeout(timerId);
    if (timeoutSeconds <= 0) return;
    timerId = setTimeout(() => {
      active.value = true;
    }, timeoutSeconds * 1000);
  }

  function onActivity() {
    if (active.value) return;
    scheduleActivation();
  }

  function dismiss() {
    active.value = false;
    scheduleActivation();
  }

  return {
    active,
    dashboardHidden,
    slides,
    slideSpeedMs,
    weatherEntity,
    calendars,
    menus,
    customSlides,
    nowPlaying,
    backgrounds,
    slideOverlays,
    overlays,
    initialize,
    imageUrl,
    forgetImageUrl,
    onActivity,
    dismiss,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useScreensaverStore, import.meta.hot));
}
