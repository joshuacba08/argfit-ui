# @argfit-ui/mobile

Mobile renderer package for ArgFit UI `3.0.0`.

This package contains touch-oriented implementations that render Ionic elements internally while keeping ArgFit public APIs vendor-independent. Application consumers should normally import components from `@argfit-ui/adaptive` instead of this renderer package.

## Install

Use the [Angular 22 quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md) for installation and the [v3 migration guide](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/migration-2-to-3.md) to upgrade.

```bash
pnpm add @ng-icons/core@^33.0.0 @angular/aria@22.3.6 @angular/cdk@22.3.6 @ionic/angular@^9.1.2 echarts@^6.1.0
```

Consumers that render mobile components directly should initialize Ionic Angular in the host application.

## Usage

```ts
import { AfButtonMobileComponent } from '@argfit-ui/mobile';
```

Prefer adaptive imports in app code:

```ts
import { AfButton, AfCard, AfInput } from '@argfit-ui/adaptive';
```

## Productive Docs

- [Quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md)
- [Theming and adaptive rendering](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/theming.md)
- [Public API](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/public-api.md)
- [Release notes](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/release-notes-3.0.0.md)
- [Migration beta/Beta+ to 1.0](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/migration-beta-to-1-0.md)

## Build

```bash
pnpm build:mobile
```
