<template>
  <div
    class="screensaver-image-slide"
    :style="url ? { backgroundImage: cssUrl(url) } : undefined"
  />
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { useScreensaverStore } from '../../stores/screensaver';
import { cssUrl } from '../../utils/cssUrl';
import type { ImageSlide } from '../../types/screensaver';

const props = defineProps<{ slide: ImageSlide }>();
const store = useScreensaverStore();

// Only slides next to the current one are mounted, so this runs about one slide ahead of the
// fade: the photo is resolved, signed and decoded before it's shown, and the background is only
// set once it's ready (a full-size decode at the start of the fade would stutter it).
const url = ref<string | null>(null);
// Keeps the decoded image alive while it's shown, so the background reuses it.
const decoded: { img: HTMLImageElement | null } = { img: null };
let seq = 0;

async function load(mediaContentId: string, retry: boolean) {
  const mySeq = ++seq;
  try {
    const signed = await store.imageUrl(mediaContentId);
    const img = new Image();
    img.src = signed;
    await img.decode();
    if (mySeq !== seq) return;
    decoded.img = img;
    url.value = signed;
  } catch (e) {
    if (mySeq !== seq) return;
    // Most likely a URL whose signature no longer works: drop it and sign again, once.
    store.forgetImageUrl(mediaContentId);
    if (retry) return load(mediaContentId, false);
    console.warn('[screensaver] Photo failed to load:', mediaContentId, e);
  }
}

watch(
  () => props.slide.mediaContentId,
  (id) => {
    url.value = null;
    decoded.img = null;
    void load(id, true);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  seq++;
  decoded.img = null;
});
</script>

<style lang="scss" scoped>
.screensaver-image-slide {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
</style>
