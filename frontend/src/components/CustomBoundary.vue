<template>
  <slot v-if="failure" name="fallback" />
  <slot v-else />
</template>

<script setup lang="ts">
import { onErrorCaptured, onMounted, ref } from 'vue';
import { describeError, useIssuesStore } from '../stores/issues';

// Wraps a component from a module resource (more-info view, screensaver slide). An error while it
// sets up or first renders swaps it for the `fallback` slot; later errors (event handlers, updates)
// are only reported. Key the boundary on what it shows, so a new component gets a fresh try.
const props = defineProps<{
  /** Names the component in the Issues entry, e.g. `More-info view "vacuum"`. */
  label: string;
}>();

const failure = ref(false);
// The boundary mounts after its children, so anything caught before then is a setup/render error
let mounted = false;
onMounted(() => {
  mounted = true;
});

onErrorCaptured((err) => {
  console.error(`[Custom component] ${props.label}`, err);
  useIssuesStore().report('resource', `${props.label} failed: ${describeError(err)}`);
  if (!mounted) failure.value = true;
  return false;
});
</script>
