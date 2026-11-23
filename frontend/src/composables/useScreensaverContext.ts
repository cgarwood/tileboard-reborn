import { inject, provide, type InjectionKey, type Ref } from 'vue';

/** What `ScreensaverOverlay` shares with the overlays drawn on top of its slides. */
export interface ScreensaverContext {
  /** Number of weather slides in the rotation. */
  weatherSlideCount: Readonly<Ref<number>>;
  /** Shows the weather slide nearest the current one, or the next one when already on one. */
  goToNearestWeatherSlide: () => void;
}

const KEY: InjectionKey<ScreensaverContext> = Symbol('screensaver');

export function provideScreensaverContext(context: ScreensaverContext) {
  provide(KEY, context);
}

export function useScreensaverContext(): ScreensaverContext | undefined {
  return inject(KEY, undefined);
}
