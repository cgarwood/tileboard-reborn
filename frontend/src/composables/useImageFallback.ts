import { computed, ref, watch } from 'vue';

/**
 * An image URL that turns to null once the image fails to load (bind `onError` to the `<img>`'s
 * `@error`), so a placeholder shows instead of a broken image. A new URL gets a fresh try.
 */
export function useImageFallback(url: () => string | null | undefined) {
  const failed = ref(false);
  watch(url, () => (failed.value = false));

  const src = computed(() => (failed.value ? null : (url() ?? null)));

  function onError() {
    failed.value = true;
  }

  return { src, onError };
}
