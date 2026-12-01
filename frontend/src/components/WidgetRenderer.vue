<template>
  <ErrorWidget v-if="failure" :widget="widget" message="Custom widget error" />
  <component v-else :is="component" :widget="widget" @vue:mounted="onChildMounted" />
</template>

<script setup lang="ts">
import { computed, onErrorCaptured, ref, watch } from 'vue';
import type { Widget } from '../types/widgets';
import { WIDGET_MAP } from './widgetMap';
import { getCustomWidget, waitingForModules } from '../utils/widgetRegistry';
import { describeError, useIssuesStore } from '../stores/issues';
import ErrorWidget from '../widgets/ErrorWidget.vue';
import PendingWidget from './PendingWidget.vue';

const props = defineProps<{ widget: Widget }>();

const builtin = computed(() => WIDGET_MAP[props.widget.type]);
const custom = computed(() => (builtin.value ? undefined : getCustomWidget(props.widget.type)));

// An unknown type waits while module resources load, since one of them may register it
const component = computed(
  () => builtin.value ?? custom.value ?? (waitingForModules.value ? PendingWidget : ErrorWidget),
);

// A custom widget that throws while setting up or first rendering is swapped for the error
// placeholder. Later errors (event handlers, updates) are only reported.
const failure = ref(false);
let childMounted = false;
function onChildMounted() {
  childMounted = true;
}
watch(
  [component, () => props.widget],
  () => {
    childMounted = false;
    failure.value = false;
  },
  { flush: 'sync' },
);

onErrorCaptured((err) => {
  if (!custom.value) return;
  console.error(`[Custom widget] ${props.widget.type}`, err);
  useIssuesStore().report(
    'resource',
    `Custom widget "${props.widget.type}" failed: ${describeError(err)}`,
  );
  if (!childMounted) failure.value = true;
  return false;
});
</script>
