import { TestBed } from '@angular/core/testing';

import type {
    AfAnalyticsCardDensity,
    AfAnalyticsCardState,
    AfAnalyticsCardTone,
    AfAnalyticsCardVariant,
    AfBadgeShape,
    AfBadgeSize,
    AfBadgeTone,
    AfBadgeVariant,
    AfBreadcrumbItem,
    AfControlSize,
    AfDataTableColumn,
    AfDataTableDensity,
    AfDataTablePagination,
    AfDataTableSelectionMode,
    AfDataTableSort,
    AfFormOption,
    AfMetricCardTone,
    AfMetricCardVariant,
    AfMetricTrendDirection,
    AfNavigationItem,
    AfPageShellDensity,
    AfPageShellVariant,
    AfValidationState,
} from '../public-api';
import { provideArgfitUi } from './providers/provide-argfit-ui';
import { AfPlatformService } from './services/platform.service';
import { ARGFIT_DARK_THEME } from './themes/argfit-dark.theme';
import { ARGFIT_GRAPHITE_THEME } from './themes/argfit-graphite.theme';
import { ARGFIT_LIGHT_THEME } from './themes/argfit-light.theme';
import { AfThemeService } from './themes/theme.service';
import { ARGFIT_TYPOGRAPHIES } from './themes/typography';
import { resolveThemeLayout } from './themes/layout';
import { AF_THEME_TOKEN_NAMES } from './tokens/theme-token-names';
import { AF_MOBILE_MEDIA_QUERY } from './tokens/breakpoints';

describe('ArgFit core systems', () => {
  it('selects the mobile renderer by available width without collapsing touch tablets', () => {
    expect(AF_MOBILE_MEDIA_QUERY).toBe('(max-width: 767.98px)');
    expect(AF_MOBILE_MEDIA_QUERY).not.toContain('pointer');
  });

  it('allows platform preference overrides', () => {
    const platform = TestBed.inject(AfPlatformService);

    platform.setPreference('mobile');
    expect(platform.platform()).toBe('mobile');

    platform.setPreference('desktop');
    expect(platform.platform()).toBe('desktop');
  });

  it('applies the dark theme tokens to the document root', () => {
    const theme = TestBed.inject(AfThemeService);

    theme.applyDarkTheme();

    const root = document.documentElement;
    expect(root.dataset['afTheme']).toBe('argfit-dark');
    expect(root.dataset['theme']).toBe('dark');
    expect(theme.currentThemeName()).toBe('argfit-dark');
    expect(theme.isDarkTheme()).toBe(true);
    expect(theme.isLightTheme()).toBe(false);
    expect(root.style.getPropertyValue('--af-bg-main')).toBe('#0A1628');
    expect(root.style.getPropertyValue('--af-primary')).toBe('#2599D5');
    expect(root.style.getPropertyValue('--af-color-accent-400')).toBe('#00D4FF');
    expect(root.style.getPropertyValue('--af-font-display')).toContain('Zalando Sans Expanded');
    expect(root.style.getPropertyValue('--af-duration-normal')).toBe('200ms');
  });

  it('applies the light theme tokens to the document root', () => {
    const theme = TestBed.inject(AfThemeService);

    theme.applyLightTheme();

    const root = document.documentElement;
    expect(root.dataset['afTheme']).toBe('argfit-light');
    expect(root.dataset['theme']).toBe('light');
    expect(theme.isLightTheme()).toBe(true);
    expect(theme.isDarkTheme()).toBe(false);
    expect(root.style.getPropertyValue('--af-bg-main')).toBe('#F0F4F8');
    expect(root.style.getPropertyValue('--af-text-main')).toBe('#102A43');
    expect(root.style.getPropertyValue('--af-primary')).toBe('#2599D5');
  });

  it('toggles between dark and light themes', () => {
    const theme = TestBed.inject(AfThemeService);

    theme.applyDarkTheme();
    expect(theme.isDarkTheme()).toBe(true);

    theme.toggleTheme();
    expect(theme.currentThemeName()).toBe('argfit-light');
    expect(theme.isLightTheme()).toBe(true);
    expect(document.documentElement.dataset['theme']).toBe('light');

    theme.toggleTheme();
    expect(theme.currentThemeName()).toBe('argfit-dark');
    expect(theme.isDarkTheme()).toBe(true);
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('keeps calendar surfaces on the active ArgFit palette across theme switches', () => {
    const theme = TestBed.inject(AfThemeService);
    const value = (token: string) => document.documentElement.style.getPropertyValue(token);

    const expectPalette = (elevated: string) => {
      expect(value('--af-calendar-surface')).toBe(value('--af-bg-surface'));
      expect(value('--af-calendar-surface-elevated')).toBe(value(elevated));
    };

    theme.applyDarkTheme();
    expectPalette('--af-surface-2');
    theme.toggleTheme();
    expectPalette('--af-bg-main');
    theme.toggleTheme();
    expectPalette('--af-surface-2');
  });

  it('applies Graphite as a distinct dark palette and restores every token when switching', () => {
    const service = TestBed.inject(AfThemeService);
    const root = document.documentElement;
    service.applyGraphiteTheme();
    expect(service.currentThemeName()).toBe('argfit-graphite');
    expect(service.isDarkTheme()).toBe(true);
    expect(root.dataset['afTheme']).toBe('argfit-graphite');
    expect(root.dataset['theme']).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(root.style.getPropertyValue('--af-calendar-surface')).toBe('#191B20');
    expect(root.style.getPropertyValue('--af-primary')).toBe('#B5F34A');
    expect(root.style.getPropertyValue('--af-accent')).toBe('#55E6B1');
    expect(root.style.getPropertyValue('--af-border-focus')).toBe(ARGFIT_GRAPHITE_THEME.tokens['--af-primary']);
    for (const palette of [ARGFIT_LIGHT_THEME, ARGFIT_GRAPHITE_THEME, ARGFIT_DARK_THEME]) {
      service.applyTheme(palette);
      for (const name of AF_THEME_TOKEN_NAMES) {
        expect(root.style.getPropertyValue(name)).toBe(palette.tokens[name]);
      }
    }
  });

  it('honours the theme passed to provideArgfitUi', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideArgfitUi({ theme: ARGFIT_LIGHT_THEME })],
    });

    const theme = TestBed.inject(AfThemeService);

    expect(theme.currentThemeName()).toBe('argfit-light');
    expect(theme.isLightTheme()).toBe(true);
    expect(document.documentElement.dataset['afTheme']).toBe('argfit-light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('preserves the type selection across every palette without mutating shared defaults', () => {
    TestBed.configureTestingModule({ providers: [provideArgfitUi({ typography: 'tech' })] });
    const service = TestBed.inject(AfThemeService);
    const root = document.documentElement;
    expect(service.currentTypography()).toBe('tech');
    expect(service.currentTheme().tokens['--af-font-family']).toContain('Inter');
    for (const preset of ARGFIT_TYPOGRAPHIES) {
      service.applyTypography(preset.id);
      for (const theme of [ARGFIT_GRAPHITE_THEME, ARGFIT_LIGHT_THEME, ARGFIT_DARK_THEME]) {
        service.applyTheme(theme);
        expect(root.dataset['afTypography']).toBe(preset.id);
        expect(root.style.getPropertyValue('--af-font-display')).toContain(preset.display);
        expect(root.style.getPropertyValue('--af-font-body')).toContain(preset.body);
        expect(root.style.getPropertyValue('--af-font-family')).toBe(service.currentTheme().tokens['--af-font-body']);
        expect(root.style.getPropertyValue('--af-font-mono')).toContain(preset.mono);
        expect(root.style.getPropertyValue('--af-primary')).toBe(theme.tokens['--af-primary']);
        expect(theme.tokens['--af-font-body']).toContain('Outfit');
      }
    }
  });

  it('restores the current custom theme typography when the preset is cleared', () => {
    const service = TestBed.inject(AfThemeService);
    const theme = {
      ...ARGFIT_DARK_THEME,
      tokens: { ...ARGFIT_DARK_THEME.tokens, '--af-font-display': 'Custom, serif' },
    };
    service.applyTheme(theme, 'editorial');
    expect(service.currentTheme().tokens['--af-font-display']).toContain('Fraunces');
    service.applyTypography('original');
    expect(service.currentTheme()).toBe(theme);
    expect(document.documentElement.style.getPropertyValue('--af-font-display')).toBe('Custom, serif');
  });

  it('keeps spacing, corners and borders independent across palette and font changes', () => {
    TestBed.configureTestingModule({ providers: [provideArgfitUi({ layout: { spacing: 'compact' } })] });
    const service = TestBed.inject(AfThemeService);
    const root = document.documentElement;
    const compact = service.currentTheme().tokens;
    expect(compact['--af-space-4']).toBe('calc(16px * 0.75)');
    expect(compact['--af-button-padding-x-md']).toBe('calc(16px * 0.75)');
    service.applyLayout({ radius: 'square', borders: 'strong' });
    service.applyTypography('tech');
    for (const theme of [ARGFIT_GRAPHITE_THEME, ARGFIT_LIGHT_THEME, ARGFIT_DARK_THEME]) {
      service.applyTheme(theme);
      const tokens = service.currentTheme().tokens;
      expect(tokens['--af-space-4']).toBe(compact['--af-space-4']);
      expect(tokens['--af-radius-lg']).toBe('0px');
      expect(tokens['--af-card-border']).toContain(theme.tokens['--af-text-main']);
      expect(tokens['--af-font-body']).toContain('Inter');
      for (const key of ['--af-border-focus', '--af-radius-pill', '--af-space-12',
        '--af-calendar-slot-height-touch', '--af-button-height-lg'] as const) {
        expect(tokens[key]).toBe(theme.tokens[key]);
      }
    }
    expect(root.dataset['afSpacing']).toBe('compact');
    expect(root.dataset['afRadius']).toBe('square');
    expect(root.dataset['afBorders']).toBe('strong');
  });

  it('derives layout from the original theme on each change and restores its custom values', () => {
    const service = TestBed.inject(AfThemeService);
    const theme = {
      ...ARGFIT_LIGHT_THEME,
      tokens: { ...ARGFIT_LIGHT_THEME.tokens, '--af-space-4': '1rem', '--af-radius-md': '0.5rem' },
    };
    service.applyTheme(theme);
    expect(service.currentTheme()).toBe(theme);
    service.applyLayout({ spacing: 'relaxed', radius: 'rounded', borders: 'subtle' });
    service.applyLayout({ spacing: 'relaxed' });
    const tokens = service.currentTheme().tokens;
    expect(tokens['--af-space-4']).toBe('calc(1rem * 1.25)');
    expect(tokens['--af-radius-md']).toBe('calc(0.5rem * 1.75)');
    expect(tokens['--af-border']).toContain('60%, transparent');
    service.applyLayout(resolveThemeLayout());
    expect(service.currentTheme()).toBe(theme);
    expect(theme.tokens['--af-space-4']).toBe('1rem');
    expect(resolveThemeLayout({ spacing: 'invalid', radius: 'rounded', borders: null }))
      .toEqual({ spacing: 'normal', radius: 'rounded', borders: 'normal' });
  });

  it('declares every token required by the design system contract', () => {
    for (const tokenName of AF_THEME_TOKEN_NAMES) {
      expect(ARGFIT_DARK_THEME.tokens[tokenName]).toBeTruthy();
      expect(ARGFIT_GRAPHITE_THEME.tokens[tokenName]).toBeTruthy();
      expect(ARGFIT_LIGHT_THEME.tokens[tokenName]).toBeTruthy();
    }
  });

  it('exports the badge contract through the public API', () => {
    const contract: {
      tone: AfBadgeTone;
      variant: AfBadgeVariant;
      size: AfBadgeSize;
      shape: AfBadgeShape;
    } = {
      tone: 'success',
      variant: 'soft',
      size: 'sm',
      shape: 'pill',
    };

    expect(contract).toEqual({
      tone: 'success',
      variant: 'soft',
      size: 'sm',
      shape: 'pill',
    });
  });

  it('exports the page shell navigation contract through the public API', () => {
    const navItem: AfNavigationItem = {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'layout-dashboard',
      badge: 3,
    };
    const breadcrumb: AfBreadcrumbItem = { id: 'root', label: 'ArgFit' };
    const density: AfPageShellDensity = 'compact';
    const variant: AfPageShellVariant = 'dashboard';

    expect(navItem.icon).toBe('layout-dashboard');
    expect(navItem.badge).toBe(3);
    expect(breadcrumb.label).toBe('ArgFit');
    expect(density).toBe('compact');
    expect(variant).toBe('dashboard');
  });

  it('exports the metric card contract through the public API', () => {
    const tone: AfMetricCardTone = 'accent';
    const variant: AfMetricCardVariant = 'surface';
    const direction: AfMetricTrendDirection = 'flat';

    expect(tone).toBe('accent');
    expect(variant).toBe('surface');
    expect(direction).toBe('flat');
  });

  it('exports the data table contract through the public API', () => {
    const density: AfDataTableDensity = 'compact';
    const selectionMode: AfDataTableSelectionMode = 'multiple';
    const columns: readonly AfDataTableColumn[] = [
      { key: 'name', header: 'Atleta', sortable: true, mobilePriority: 'primary' },
      { key: 'bestJump', header: 'Mejor salto', align: 'end', mobilePriority: 'secondary' },
    ];
    const sort: AfDataTableSort = { key: 'bestJump', direction: 'desc' };
    const pagination: AfDataTablePagination = { pageIndex: 0, pageSize: 8, totalItems: 12 };

    expect(density).toBe('compact');
    expect(selectionMode).toBe('multiple');
    expect(columns[0].mobilePriority).toBe('primary');
    expect(sort.direction).toBe('desc');
    expect(pagination.pageSize).toBe(8);
  });

  it('exports the analytics card contract through the public API', () => {
    const density: AfAnalyticsCardDensity = 'comfortable';
    const variant: AfAnalyticsCardVariant = 'surface';
    const tone: AfAnalyticsCardTone = 'accent';
    const state: AfAnalyticsCardState = 'ready';

    expect(density).toBe('comfortable');
    expect(variant).toBe('surface');
    expect(tone).toBe('accent');
    expect(state).toBe('ready');
  });

  it('exports the form controls contract through the public API', () => {
    const option: AfFormOption<'cmj'> = {
      value: 'cmj',
      label: 'CMJ',
      hint: 'Countermovement Jump',
    };
    const size: AfControlSize = 'md';
    const validation: AfValidationState = 'success';

    expect(option.value).toBe('cmj');
    expect(option.hint).toBe('Countermovement Jump');
    expect(size).toBe('md');
    expect(validation).toBe('success');
  });
});
