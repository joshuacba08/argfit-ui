import { InjectionToken } from '@angular/core';

import type { AfPlatformPreference } from '../types/platform.types';
import type { AfThemeDefinition } from '../themes/theme.types';
import type { AfTypographyPreset } from '../themes/typography';
import type { AfThemeLayout } from '../themes/layout';

export interface AfUiConfig {
  readonly platform?: AfPlatformPreference;
  readonly theme?: AfThemeDefinition;
  readonly typography?: AfTypographyPreset;
  readonly layout?: Partial<AfThemeLayout>;
  /** Traduce al español los controles de escritorio compatibles. */
  readonly locale?: 'es';
}

export const AF_UI_CONFIG = new InjectionToken<AfUiConfig>('AF_UI_CONFIG', {
  providedIn: 'root',
  factory: () => ({}),
});
