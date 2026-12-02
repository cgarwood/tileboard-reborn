import type { Component } from 'vue';
import type { Widget } from '../types/widgets';
// A circular import (WidgetRenderer reads WIDGET_MAP), which is fine: neither module uses the other
// until render time.
import WidgetRenderer from './WidgetRenderer.vue';
import SpacerWidget from '../widgets/SpacerWidget.vue';
import SensorWidget from '../widgets/SensorWidget.vue';
import SwitchWidget from '../widgets/SwitchWidget.vue';
import WeatherWidget from '../widgets/WeatherWidget.vue';
import ClimateWidget from '../widgets/ClimateWidget.vue';
import ButtonWidget from '../widgets/ButtonWidget.vue';
import FanWidget from '../widgets/FanWidget.vue';
import NumberWidget from '../widgets/NumberWidget.vue';
import CalendarWidget from '../widgets/CalendarWidget.vue';
import LightWidget from '../widgets/LightWidget.vue';
import ListWidget from '../widgets/ListWidget.vue';
import CameraWidget from '../widgets/CameraWidget.vue';
import SensorIconWidget from '../widgets/SensorIconWidget.vue';
import LockWidget from '../widgets/LockWidget.vue';
import MenuWidget from '../widgets/MenuWidget.vue';
import ConditionalWidget from '../widgets/ConditionalWidget.vue';
import HtmlWidget from '../widgets/HtmlWidget.vue';
import AlertWidget from '../widgets/AlertWidget.vue';
import GaugeWidget from '../widgets/GaugeWidget.vue';
import HeroWidget from '../widgets/HeroWidget.vue';
import MediaPlayerWidget from '../widgets/MediaPlayerWidget.vue';

/** Built-in widget types. Custom widgets (registered by module resources) can't replace these. */
export const WIDGET_MAP: Record<string, Component> = {
  spacer: SpacerWidget,
  sensor: SensorWidget,
  switch: SwitchWidget,
  weather: WeatherWidget,
  climate: ClimateWidget,
  button: ButtonWidget,
  fan: FanWidget,
  number: NumberWidget,
  calendar: CalendarWidget,
  light: LightWidget,
  list: ListWidget,
  camera: CameraWidget,
  sensor_icon: SensorIconWidget,
  lock: LockWidget,
  menu: MenuWidget,
  conditional: ConditionalWidget,
  html: HtmlWidget,
  alert: AlertWidget,
  gauge: GaugeWidget,
  hero: HeroWidget,
  media_player: MediaPlayerWidget,
};

/**
 * The component to render a widget with. Built-ins render directly; custom and unknown types go
 * through WidgetRenderer, which waits for module resources and catches custom widget errors.
 * Skipping it for built-ins saves a component, its computeds, a watcher and an error hook per
 * widget.
 */
export function rendererFor(widget: Widget): Component {
  return WIDGET_MAP[widget.type] ?? WidgetRenderer;
}
