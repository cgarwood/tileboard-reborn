/** The dialog's own views, which `more_info.type` can name. Custom views can't use these names. */
export const BUILT_IN_MORE_INFO_VIEWS = [
  'light',
  'climate',
  'number',
  'weather',
  'media_player',
  'sensor',
] as const;

export type BuiltInMoreInfoView = (typeof BUILT_IN_MORE_INFO_VIEWS)[number];

export interface MoreInfoConfig {
  disabled?: boolean;
  /** The view to show instead of the domain's default: a built-in view or a custom one. */
  type?: string;
  entity_id?: string;
  title?: string | Record<string, string>;
  subtitle?: string | Record<string, string>;
  header_background?: string | Record<string, string>;
  chart?: false;
  chart_hours?: number;
  chart_min?: number;
  chart_max?: number;
}
