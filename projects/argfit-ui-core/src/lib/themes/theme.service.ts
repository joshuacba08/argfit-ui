import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

import { AF_UI_CONFIG } from '../config/argfit-ui.config';
import { ARGFIT_DARK_THEME } from './argfit-dark.theme';
import { ARGFIT_GRAPHITE_THEME } from './argfit-graphite.theme';
import { ARGFIT_LIGHT_THEME } from './argfit-light.theme';
import type { AfThemeDefinition, AfThemeKind } from './theme.types';
import { withTypography, type AfTypographyPreset } from './typography';
import { resolveThemeLayout, withLayout, type AfThemeLayout } from './layout';

/** Built-in palettes by selector key. Multiple palettes can share a colour scheme. */
export const ARGFIT_THEMES = {
  dark: ARGFIT_DARK_THEME,
  light: ARGFIT_LIGHT_THEME,
  graphite: ARGFIT_GRAPHITE_THEME,
} as const;

/**
 * Runtime API for applying ArgFit themes.
 *
 * Themes are CSS-custom-property maps; this service writes them onto
 * `document.documentElement` along with `data-af-theme` and `data-theme`
 * attributes so styles and external tooling can react to the active theme.
 */
@Injectable({
  providedIn: 'root',
})
export class AfThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly config = inject(AF_UI_CONFIG);
  private readonly baseTheme = signal<AfThemeDefinition>(
    this.config.theme ?? ARGFIT_DARK_THEME,
  );
  private readonly typography = signal<AfTypographyPreset>(this.config.typography ?? 'original');
  private readonly layout = signal(resolveThemeLayout(this.config.layout));

  readonly currentLayout = this.layout.asReadonly();
  readonly currentTypography = this.typography.asReadonly();
  readonly currentTheme = computed(() => withLayout(withTypography(this.baseTheme(), this.typography()), this.layout()));
  readonly currentThemeName = computed(() => this.baseTheme().name);
  readonly currentThemeKind = computed<AfThemeKind>(() => this.baseTheme().kind);
  readonly isDarkTheme = computed(() => this.currentThemeKind() === 'dark');
  readonly isLightTheme = computed(() => this.currentThemeKind() === 'light');

  constructor() {
    this.writeTheme();
  }

  applyDefaultTheme(): void {
    this.applyTheme(ARGFIT_DARK_THEME);
  }

  applyDarkTheme(): void {
    this.applyTheme(ARGFIT_DARK_THEME);
  }

  applyLightTheme(): void {
    this.applyTheme(ARGFIT_LIGHT_THEME);
  }

  applyGraphiteTheme(): void {
    this.applyTheme(ARGFIT_GRAPHITE_THEME);
  }

  /** Binary colour-scheme toggle. Use applyTheme to select a specific palette. */
  toggleTheme(): void {
    this.applyTheme(this.isDarkTheme() ? ARGFIT_LIGHT_THEME : ARGFIT_DARK_THEME);
  }

  applyTypography(preset: AfTypographyPreset): void {
    this.typography.set(preset);
    this.writeTheme();
  }

  applyLayout(changes: Partial<AfThemeLayout>): void {
    this.layout.update(current => resolveThemeLayout({ ...current, ...changes }));
    this.writeTheme();
  }

  applyTheme(theme: AfThemeDefinition, typography = this.typography(), layout = this.layout()): void {
    this.baseTheme.set(theme);
    this.typography.set(typography);
    this.layout.set(layout);
    this.writeTheme();
  }

  private writeTheme(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const theme = this.currentTheme();
    const root = this.document.documentElement;
    const layout = this.layout();
    root.dataset['afSpacing'] = layout.spacing;
    root.dataset['afRadius'] = layout.radius;
    root.dataset['afBorders'] = layout.borders;
    root.dataset['afTypography'] = this.typography();
    root.dataset['afTheme'] = theme.name;
    root.dataset['theme'] = theme.kind;
    root.style.colorScheme = theme.kind;

    for (const [tokenName, tokenValue] of Object.entries(theme.tokens)) {
      root.style.setProperty(tokenName, tokenValue);
    }
  }
}
