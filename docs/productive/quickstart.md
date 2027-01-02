# Productive Quickstart

ArgFit UI 3 uses Angular 22.3 and Ionic Angular 9. See the [migration guide](./migration-2-to-3.md) before upgrading an existing app.

## Requirements

| Requirement | Productive target |
| --- | --- |
| Angular | `22.3.x` standalone app |
| TypeScript | `6.0.x` |
| Node | `^22.22.3`, `^24.15.0` or `^26.0.0` |
| Ionic Angular | `^9.1.2` |
| Package manager | pnpm `10.x` |
| Rendering | Browser application; SSR remains outside the current productive scope |

## Install from npm

```bash
pnpm add @angular/cdk@22.3 @ionic/angular@9.1.2 @lucide/angular@1.98.0 @ng-icons/core@33 echarts@^6.1.0
pnpm add @argfit-ui/core@3.0.0 @argfit-ui/primitives@3.0.0 @argfit-ui/chart-runtime@3.0.0 @argfit-ui/desktop@3.0.0 @argfit-ui/mobile@3.0.0 @argfit-ui/adaptive@3.0.0
```

Import `@argfit-ui/core/fonts.css` once in your global CSS to host the supplied Latin fonts locally.

## Install from source

In the ArgFit UI repository at tag `v3.0.0`, build the packages with pnpm 10.28.2.

```bash
pnpm install --frozen-lockfile
pnpm pack:production
```

Copy the six UI archives from `dist/production-tarballs/` into `vendor/` in your Angular 22.3 app. The MCP archive is separate. Install the archives together so every internal peer resolves to the same build.

```bash
pnpm add @angular/cdk@22.3 @ionic/angular@9.1.2 @lucide/angular@1.98.0 @ng-icons/core@33 echarts@^6.1.0
pnpm add ./vendor/argfit-ui-core-3.0.0.tgz ./vendor/argfit-ui-primitives-3.0.0.tgz ./vendor/argfit-ui-chart-runtime-3.0.0.tgz ./vendor/argfit-ui-desktop-3.0.0.tgz ./vendor/argfit-ui-mobile-3.0.0.tgz ./vendor/argfit-ui-adaptive-3.0.0.tgz
```

## Bootstrap The Runtime

```ts
import { ApplicationConfig } from '@angular/core';
import { provideIonicAngular } from '@ionic/angular';
import { ARGFIT_DARK_THEME, provideArgfitUi } from '@argfit-ui/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideIonicAngular(),
    provideArgfitUi({
      theme: ARGFIT_DARK_THEME,
      platform: 'auto',
    }),
  ],
};
```

The productive bootstrap remains intentionally small:

- `provideArgfitUi` owns the shared runtime configuration
- `AfThemeService` owns theme application and switching
- `AfPlatformService` owns renderer preference and adaptive resolution
- `AfToastService` owns application-level transient feedback orchestration

## Preferred Consumer Path

Use semantic components from `@argfit-ui/adaptive` in application code:

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  AfButton,
  AfCard,
  AfCardContentDirective,
  AfCardHeaderDirective,
  AfCardTitleDirective,
  AfDataTable,
  AfDialog,
  AfInlineMessage,
} from '@argfit-ui/adaptive';
import { AfChart } from '@argfit-ui/adaptive/chart';

@Component({
  selector: 'app-productive-overview',
  imports: [
    AfButton,
    AfCard,
    AfCardContentDirective,
    AfCardHeaderDirective,
    AfCardTitleDirective,
    AfDataTable,
    AfDialog,
    AfInlineMessage,
  ],
  template: `
    <af-card variant="panel" tone="primary">
      <header afCardHeader>
        <h2 afCardTitle>Productive overview</h2>
      </header>

      <div afCardContent>
        <af-inline-message severity="info" title="Ready">
          Adaptive components remain the preferred app-facing path.
        </af-inline-message>

        <af-button>Review release gate</af-button>
      </div>
    </af-card>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductiveOverviewComponent {}
```

Renderer-specific packages remain public, but they are an explicit opt-in path for intentional desktop/mobile integration work rather than the default application contract.

Charts are the one deliberate secondary entry point. Import `AfChart` eagerly from `@argfit-ui/adaptive/chart`; its ECharts runtime still loads only when the first chart is drawn. Treat `@argfit-ui/chart-runtime` as an installed technical peer, never as an application import.

## Local Validation Before Shipping

The productive baseline is only credible if the repo-level gates remain green:

```bash
pnpm build:all
pnpm test:all
pnpm release:production:check
```

Use the broader gate before tagging or opening a final release workflow. `pnpm build:all` alone proves the docs front and showcase build, but it does not replace the production gate.

## Next Reading

- [Productive components](./components.md)
- [Productive API reference](./api-reference.md)
- [Productive accessibility](./accessibility.md)
- [Productive theming](./theming.md)
- [Migration beta/Beta+ to 1.0](./migration-beta-to-1-0.md)
- [Migration 1.x to 2.0](./migration-1-to-2.md)
- [Productive release notes](./release-notes-3.0.0.md)
- [Productive quality gates](./quality-gates.md)
