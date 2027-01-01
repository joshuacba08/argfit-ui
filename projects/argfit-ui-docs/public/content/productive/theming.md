# Productive Theming And Adaptive Rendering

ArgFit UI `1.0.0` remains token-driven. Consumers configure the runtime once, then use semantic `Af*` components from `@argfit-ui/adaptive`.

## Bootstrap The Theme Runtime

```ts
import { ApplicationConfig } from '@angular/core';
import { ARGFIT_DARK_THEME, provideArgfitUi } from '@argfit-ui/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideArgfitUi({
      theme: ARGFIT_DARK_THEME,
      platform: 'auto',
    }),
  ],
};
```

The productive contract ships with:

- `ARGFIT_DARK_THEME`
- `ARGFIT_LIGHT_THEME`
- `ARGFIT_GRAPHITE_THEME`
- `ARGFIT_THEMES` (keys `dark`, `light`, `graphite`)
- `AF_BASE_THEME_TOKENS`
- `AF_THEME_TOKEN_NAMES`
- `AfThemeService`

## Switch Themes At Runtime

Set `theme: ARGFIT_GRAPHITE_THEME` at bootstrap or call `theme.applyGraphiteTheme()` at runtime.
Use `theme.applyTheme(ARGFIT_THEMES[key])` for a three-way selector. The active palette is
available through `currentThemeName()` and `data-af-theme`. Both Graphite and Dark use the
dark colour scheme, so `isDarkTheme()` stays true and `data-theme` remains `dark`.
The existing `toggleTheme()` switches between light and dark colour schemes.

```ts
import { Component, inject } from '@angular/core';
import { ARGFIT_DARK_THEME, ARGFIT_LIGHT_THEME, AfThemeService } from '@argfit-ui/core';

@Component({
  selector: 'app-theme-toggle',
  template: `<button type="button" (click)="toggleTheme()">Theme</button>`,
})
export class ThemeToggleComponent {
  private readonly theme = inject(AfThemeService);

  toggleTheme(): void {
    this.theme.applyTheme(this.theme.isDarkTheme() ? ARGFIT_LIGHT_THEME : ARGFIT_DARK_THEME);
  }
}
```

## Token Contract

Visual values should come from `--af-*` custom properties. Consumer CSS can reference tokens for app-level layout without depending on PrimeNG or Ionic classes:

```css
.dashboard-panel {
  background: var(--af-bg-surface);
  border: 1px solid var(--af-border-soft);
  border-radius: var(--af-radius-lg);
  color: var(--af-text-main);
  padding: var(--af-space-4);
}
```

If you need token-aware utilities, import token names from `@argfit-ui/core` instead of hardcoding vendor selectors or copying renderer internals.

## Adaptive Platform Preference

ArgFit chooses a renderer through `AfPlatformService`.

```ts
import { Component, inject } from '@angular/core';
import { AfPlatformService } from '@argfit-ui/core';

@Component({
  selector: 'app-platform-preview',
  template: `
    <button type="button" (click)="platform.setPreference('desktop')">Desktop</button>
    <button type="button" (click)="platform.setPreference('mobile')">Mobile</button>
    <button type="button" (click)="platform.setPreference('auto')">Auto</button>
  `,
})
export class PlatformPreviewComponent {
  protected readonly platform = inject(AfPlatformService);
}
```

Supported preferences:

| Preference | Behavior |
| --- | --- |
| `auto` | Uses viewport and media-query detection. |
| `desktop` | Forces desktop renderer components. |
| `mobile` | Forces mobile renderer components. |

## Productive Theming Rules

- Prefer adaptive imports in application code.
- Treat PrimeNG and Ionic selectors as internal implementation details.
- Override tokens or build app-level wrappers instead of styling renderer internals.
- Keep app-level utility layers small and semantic.
- Validate visual changes with the same production gate that protects the package contract.

## Related Docs

- [Productive quickstart](./quickstart.md)
- [Productive API reference](./api-reference.md)
- [Productive components](./components.md)
- [Productive quality gates](./quality-gates.md)
