<template>
  <q-dialog v-model="dialogOpen" @hide="emit('hide')">
    <q-card
      class="more-info-dialog"
      :class="{ 'more-info-dialog--wide': contentType === 'media_player' || customView?.wide }"
    >
      <div class="more-info-dialog__header" :style="headerBgStyle">
        <div class="more-info-dialog__header-text">
          <div class="more-info-dialog__title">{{ dialogTitle }}</div>
          <div v-if="dialogSubtitle" class="more-info-dialog__subtitle">{{ dialogSubtitle }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="white" @click="dialogOpen = false" />
      </div>

      <div class="more-info-dialog__content">
        <div v-if="contentType === 'pending'" class="more-info-dialog__pending">
          <q-spinner size="32px" />
        </div>
        <CustomBoundary
          v-else-if="contentType === 'custom' && customView"
          :key="customName"
          :label="`More-info view ${customName}`"
        >
          <component
            :is="customView.component"
            :entity-id="entityId"
            :widget="showsOtherEntity ? undefined : widget"
            :config="moreInfoConfig"
          />
          <template #fallback>
            <div class="more-info-dialog__error">
              <q-icon name="mdi-alert-circle-outline" size="22px" />
              <div>Custom more-info view error</div>
            </div>
          </template>
        </CustomBoundary>
        <MoreInfoLight v-else-if="contentType === 'light'" :entity-id="entityId!" />
        <MoreInfoClimate v-else-if="contentType === 'climate'" :entity-id="entityId!" />
        <MoreInfoNumber v-else-if="contentType === 'number'" :entity-id="entityId!" />
        <MoreInfoWeather v-else-if="contentType === 'weather'" :entity-id="entityId!" />
        <MoreInfoMediaPlayer
          v-else-if="contentType === 'media_player'"
          :entity-id="entityId!"
          :seek-step="seekStep"
        />
        <MoreInfoSensor
          v-else
          :entity-id="entityId ?? ''"
          :chart-enabled="moreInfoConfig.chart !== false"
          :chart-hours="moreInfoConfig.chart_hours"
          :chart-min="moreInfoConfig.chart_min"
          :chart-max="moreInfoConfig.chart_max"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useHomeAssistantStore } from '../../stores/home-assistant';
import { useIssuesStore } from '../../stores/issues';
import {
  getCustomMoreInfo,
  getCustomMoreInfoForDomain,
  waitingForModules,
} from '../../utils/widgetRegistry';
import CustomBoundary from '../CustomBoundary.vue';
import { makeResolveCtx, resolveWidgetProp } from '../../utils/resolveWidgetProp';
import type { Widget } from '../../types/widgets';
import {
  BUILT_IN_MORE_INFO_VIEWS,
  type BuiltInMoreInfoView,
  type MoreInfoConfig,
} from '../../types/more-info';
import MoreInfoSensor from './MoreInfoSensor.vue';
import MoreInfoLight from './MoreInfoLight.vue';
import MoreInfoNumber from './MoreInfoNumber.vue';
import MoreInfoClimate from './MoreInfoClimate.vue';
import MoreInfoWeather from './MoreInfoWeather.vue';
import MoreInfoMediaPlayer from './MoreInfoMediaPlayer.vue';

const props = defineProps<{
  /** Widget it was opened from, if any; without one the dialog describes the entity alone. */
  widget?: Widget | undefined;
  entityIdOverride?: string;
}>();
const emit = defineEmits<{ hide: [] }>();

const dialogOpen = ref(true);

const haStore = useHomeAssistantStore();

const entityId = computed(
  () =>
    props.entityIdOverride ?? props.widget?.more_info?.entity_id ?? props.widget?.entity ?? null,
);

const entity = computed(() => (entityId.value ? (haStore.states[entityId.value] ?? null) : null));

// A more_info action naming another entity: the widget's title, subtitle and more_info settings
// describe the widget's own entity, so this one gets its own name and the default dialog.
const showsOtherEntity = computed(
  () =>
    !!props.entityIdOverride &&
    props.entityIdOverride !== (props.widget?.more_info?.entity_id ?? props.widget?.entity),
);

const moreInfoConfig = computed<MoreInfoConfig>(() =>
  showsOtherEntity.value ? {} : (props.widget?.more_info ?? {}),
);
const widgetTitle = computed(() => (showsOtherEntity.value ? undefined : props.widget?.title));
const widgetSubtitle = computed(() =>
  showsOtherEntity.value ? undefined : props.widget?.subtitle,
);

/** The media widget's `seek_step`, for the rewind/fast-forward buttons. */
const seekStep = computed(() => {
  const step = showsOtherEntity.value ? undefined : props.widget?.seek_step;
  return typeof step === 'number' ? step : undefined;
});

const resolveCtx = computed(() => makeResolveCtx(haStore.states, entity.value));

const dialogTitle = computed(() => {
  const override = moreInfoConfig.value.title;
  if (override) return resolveWidgetProp(override, resolveCtx.value) ?? '';
  return (
    resolveWidgetProp(widgetTitle.value, resolveCtx.value) ??
    entity.value?.attributes.friendly_name ??
    entityId.value ??
    'More Info'
  );
});

const dialogSubtitle = computed(() => {
  const override = moreInfoConfig.value.subtitle;
  if (override) return resolveWidgetProp(override, resolveCtx.value);
  return resolveWidgetProp(widgetSubtitle.value, resolveCtx.value);
});

const headerBgStyle = computed(() => {
  const bg = moreInfoConfig.value.header_background;
  if (!bg) return undefined;
  const resolved = resolveWidgetProp(bg, resolveCtx.value);
  return resolved ? { background: resolved } : undefined;
});

function domainView(domain: string): BuiltInMoreInfoView {
  switch (domain) {
    case 'light':
    case 'climate':
    case 'weather':
    case 'media_player':
      return domain;
    case 'number':
    case 'input_number':
      return 'number';
    default:
      return 'sensor';
  }
}

function isBuiltInView(name: string): name is BuiltInMoreInfoView {
  return (BUILT_IN_MORE_INFO_VIEWS as readonly string[]).includes(name);
}

/**
 * The view to show: `more_info.type` (a built-in or custom view), else a custom view registered
 * for the entity's domain, else the domain's built-in view. A custom `type` nobody has registered
 * waits while module resources load, then falls back to the domain's view.
 */
const resolvedView = computed<
  { kind: 'builtin'; name: BuiltInMoreInfoView } | { kind: 'custom'; name: string } | 'pending'
>(() => {
  const domain = entityId.value?.split('.')[0] ?? '';
  const type = moreInfoConfig.value.type;
  if (typeof type === 'string' && type) {
    // Built-in views need an entity; without one the sensor view shows the placeholder
    if (isBuiltInView(type)) return { kind: 'builtin', name: entityId.value ? type : 'sensor' };
    if (getCustomMoreInfo(type)) return { kind: 'custom', name: type };
    if (waitingForModules.value) return 'pending';
    useIssuesStore().report('config', `Unknown more-info view "${type}"`, { level: 'warning' });
  }
  const forDomain = getCustomMoreInfoForDomain(domain);
  if (forDomain && getCustomMoreInfo(forDomain)) return { kind: 'custom', name: forDomain };
  return { kind: 'builtin', name: domainView(domain) };
});

const customName = computed(() =>
  typeof resolvedView.value === 'object' && resolvedView.value.kind === 'custom'
    ? resolvedView.value.name
    : '',
);
const customView = computed(() =>
  customName.value ? getCustomMoreInfo(customName.value) : undefined,
);

const contentType = computed(() => {
  const view = resolvedView.value;
  if (view === 'pending') return 'pending';
  return view.kind === 'custom' ? 'custom' : view.name;
});
</script>

<style lang="scss" scoped>
.more-info-dialog {
  width: min(480px, 95vw);
  background: #1e1e2e;
  color: #fff;
  overflow: hidden;

  &__header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 12px 16px 20px;
    background: rgba(255, 255, 255, 0.06);
    min-height: 64px;
  }

  &__header-text {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: 1.1rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__subtitle {
    font-size: 0.75rem;
    opacity: 0.65;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-top: 2px;
  }

  &__content {
    max-height: 70vh;
    overflow-y: auto;
  }

  &__pending,
  &__error {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 32px 16px;
    opacity: 0.8;
  }
}

// The media player puts its art beside the controls in landscape
:root.layout--landscape .more-info-dialog--wide {
  width: min(820px, 95vw);
}
</style>
