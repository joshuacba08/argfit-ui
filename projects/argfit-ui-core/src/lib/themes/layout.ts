import type { AfThemeTokenName } from '../tokens/theme-token-names';
import type { AfThemeDefinition } from './theme.types';

export const ARGFIT_LAYOUT_OPTIONS = {
  spacing: [
    { value: 'compact', label: 'Compact' },
    { value: 'normal', label: 'Normal' },
    { value: 'relaxed', label: 'Relaxed' },
  ],
  radius: [
    { value: 'square', label: 'Square' },
    { value: 'normal', label: 'Normal' },
    { value: 'rounded', label: 'Rounded' },
  ],
  borders: [
    { value: 'subtle', label: 'Subtle' },
    { value: 'normal', label: 'Normal' },
    { value: 'strong', label: 'Strong' },
  ],
} as const;

export type AfThemeLayout = {
  readonly [K in keyof typeof ARGFIT_LAYOUT_OPTIONS]: (typeof ARGFIT_LAYOUT_OPTIONS)[K][number]['value'];
};

/** Validate saved preferences and Storybook globals independently. */
export function resolveThemeLayout(values: Partial<Record<keyof AfThemeLayout, unknown>> = {}): AfThemeLayout {
  return {
    spacing: ARGFIT_LAYOUT_OPTIONS.spacing.find(item => item.value === values.spacing)?.value ?? 'normal',
    radius: ARGFIT_LAYOUT_OPTIONS.radius.find(item => item.value === values.radius)?.value ?? 'normal',
    borders: ARGFIT_LAYOUT_OPTIONS.borders.find(item => item.value === values.borders)?.value ?? 'normal',
  };
}

// Larger steps also size touch targets. Leave those, hairlines and time slots alone.
const spacingTokens = [
  '--af-space-1', '--af-space-1_5', '--af-space-2', '--af-space-3',
  '--af-space-4', '--af-space-5', '--af-space-6', '--af-button-gap',
  '--af-button-padding-x-sm', '--af-button-padding-x-md', '--af-button-padding-x-lg',
] as const satisfies readonly AfThemeTokenName[];

const radii = [
  '--af-radius-xs', '--af-radius-sm', '--af-radius-md',
  '--af-radius-lg', '--af-radius-xl', '--af-radius-2xl',
] as const satisfies readonly AfThemeTokenName[];

const borders = [
  '--af-border-soft', '--af-border', '--af-border-strong',
  '--af-input-border', '--af-card-border', '--af-calendar-grid-line',
] as const satisfies readonly AfThemeTokenName[];

export function withLayout(theme: AfThemeDefinition, layout: AfThemeLayout): AfThemeDefinition {
  const { spacing, radius, borders: contrast } = layout;
  if (spacing === 'normal' && radius === 'normal' && contrast === 'normal') return theme;

  const tokens = { ...theme.tokens };
  if (spacing !== 'normal') {
    const factor = spacing === 'compact' ? 0.75 : 1.25;
    for (const key of spacingTokens) tokens[key] = `calc(${tokens[key]} * ${factor})`;
  }
  if (radius !== 'normal') {
    for (const key of radii) tokens[key] = radius === 'square' ? '0px' : `calc(${tokens[key]} * 1.75)`;
  }
  if (contrast !== 'normal') {
    for (const key of borders) {
      tokens[key] = contrast === 'subtle'
        ? `color-mix(in srgb, ${tokens[key]} 60%, transparent)`
        : `color-mix(in srgb, ${tokens[key]} 80%, ${tokens['--af-text-main']})`;
    }
  }
  return { ...theme, tokens };
}
