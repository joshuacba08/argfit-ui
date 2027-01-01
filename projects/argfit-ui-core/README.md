# @argfit-ui/core

Core runtime package for ArgFit UI `2.8.0`.

It contains vendor-agnostic tokens, themes, shared types, platform services and `provideArgfitUi`. This package must not import PrimeNG, Ionic, desktop, mobile or adaptive implementations.

## Install

For Angular 22, use [the local build instructions](https://github.com/joshuacba08/argfit-ui/blob/develop/docs/productive/quickstart.md). The published 2.8.0 packages target Angular 21.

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

## Productive Docs

- [Quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md)
- [Theming and adaptive rendering](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/theming.md)
- [Public API](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/public-api.md)
- [Release notes](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/release-notes-2.8.0.md)
- [Support policy](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/support-policy.md)

## Build

```bash
pnpm build:core
```
