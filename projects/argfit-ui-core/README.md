# @argfit-ui/core

Core runtime package for ArgFit UI `3.0.0`.

It contains vendor-agnostic tokens, themes, shared types, platform services and `provideArgfitUi`. This package must not import PrimeNG, Ionic, desktop, mobile or adaptive implementations.

## Install

Use the [Angular 22 quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md) for installation and the [v3 migration guide](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/migration-2-to-3.md) to upgrade.

Peer dependencies:

```bash
pnpm add @angular/common@^22.3.0 @angular/core@^22.3.0
```

## Usage

```ts
import { ARGFIT_DARK_THEME, provideArgfitUi } from '@argfit-ui/core';

export const appConfig = {
	providers: [
		provideArgfitUi({
			theme: ARGFIT_DARK_THEME,
			platform: 'auto',
		}),
	],
};
```

## Typography

Import the optional local Latin fonts once in your global stylesheet.

```css
@import '@argfit-ui/core/fonts.css';
```

Choose a preset with `provideArgfitUi({ typography: 'tech' })` or call
`AfThemeService.applyTypography('studio')` on the injected service. Changing
the palette preserves the selection. The `original` option restores the current
theme's own font stacks, including custom themes.

| Preset | Headings | Interface | Code |
| --- | --- | --- | --- |
| `original` | Zalando Sans Expanded | Outfit | JetBrains Mono |
| `tech` | Space Grotesk | Inter | Geist Mono |
| `studio` | Manrope | DM Sans | JetBrains Mono |
| `editorial` | Fraunces | DM Sans | Geist Mono |

The font files and their individual OFL notices live together in `fonts/`.

## Spacing and borders

Set independent layout defaults alongside the palette and typography.

```ts
provideArgfitUi({
  layout: { spacing: 'compact', radius: 'rounded', borders: 'strong' },
});
```

| Setting | Choices | Effect |
| --- | --- | --- |
| `spacing` | compact, normal, relaxed | 75%, 100% or 125% of spacing steps 1–6, button gap and inline padding |
| `radius` | square, normal, rounded | Zero, original or 1.75 times the theme's XS–2XL corner radii |
| `borders` | subtle, normal, strong | Contrast of surface, field, card and calendar grid lines |

All values default to `normal`. On the injected `AfThemeService`, call
`applyLayout({ spacing: 'relaxed' })` for a partial update, read `currentLayout()`,
or call `applyLayout(resolveThemeLayout())` to restore the theme's own values.
Palette and font changes preserve the layout. Button heights, calendar slot
heights, pill shapes and focus styles keep their original tokens.

## Productive Docs

- [Quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md)
- [Theming and adaptive rendering](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/theming.md)
- [Public API](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/public-api.md)
- [Release notes](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/release-notes-3.0.0.md)
- [Support policy](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/support-policy.md)

## Build

```bash
pnpm build:core
```
