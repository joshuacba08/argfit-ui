import type { AfThemeDefinition } from './theme.types';

/** Families in heading, interface and code order. The original uses the theme's own stacks. */
export const ARGFIT_TYPOGRAPHIES = [
  { id: 'original', label: 'ArgFit', display: 'Zalando Sans Expanded', body: 'Outfit', mono: 'JetBrains Mono' },
  { id: 'tech', label: 'Tech', display: 'Space Grotesk', body: 'Inter', mono: 'Geist Mono' },
  { id: 'studio', label: 'Studio', display: 'Manrope', body: 'DM Sans', mono: 'JetBrains Mono' },
  { id: 'editorial', label: 'Editorial', display: 'Fraunces', body: 'DM Sans', mono: 'Geist Mono' },
] as const;

export type AfTypographyPreset = (typeof ARGFIT_TYPOGRAPHIES)[number]['id'];

export function withTypography(theme: AfThemeDefinition, preset: AfTypographyPreset): AfThemeDefinition {
  const pair = ARGFIT_TYPOGRAPHIES.find(option => option.id === preset);
  if (!pair || pair.id === 'original') return theme;

  const body = `"${pair.body}", system-ui, sans-serif`;
  const fallback = pair.id === 'editorial' ? 'Georgia, serif' : 'system-ui, sans-serif';
  return {
    ...theme,
    tokens: {
      ...theme.tokens,
      '--af-font-display': `"${pair.display}", ${fallback}`,
      '--af-font-body': body,
      '--af-font-family': body,
      '--af-font-mono': `"${pair.mono}", ui-monospace, monospace`,
    },
  };
}
