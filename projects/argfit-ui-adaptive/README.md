# @argfit-ui/adaptive

Primary consumer component package for ArgFit UI `2.8.0`.

It contains lightweight orchestration components that select desktop or mobile renderers through `AfPlatformService`. Adaptive components should not import PrimeNG or Ionic directly, and application consumers should normally use this package for UI components.

## Install

For Angular 22, use [the local build instructions](https://github.com/joshuacba08/argfit-ui/blob/develop/docs/productive/quickstart.md). The published 2.8.0 packages target Angular 21.

Install the renderer dependencies in your Angular app.

```bash
pnpm add @angular/cdk@^22.3.0 @angular/forms@^22.3.0 @ionic/angular@^9.1.2 @lucide/angular@^1.98.0 @ng-icons/core@^33.0.0 echarts@^6.1.0
```

## Usage

```ts
import { AfButton, AfCard, AfInput, AfPageShell } from '@argfit-ui/adaptive';
```

Calendar-only consumers may use the secondary entry point:

```ts
import { AfCalendar } from '@argfit-ui/adaptive/calendar';
```

Charts use a lazy-friendly secondary entry point:

```ts
import { AfChart } from '@argfit-ui/adaptive/chart';
```

`@argfit-ui/chart-runtime` is a technical peer and must not be imported by applications.

```html
<af-page-shell title="Dashboard" [navItems]="navItems">
	<af-card variant="panel">
		<div afCardContent>
			<af-input label="Athlete" placeholder="Search athlete" />
			<af-button>Start session</af-button>
		</div>
	</af-card>
</af-page-shell>
```

## Productive Docs

- [Quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md)
- [Components](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/components.md)
- [Public API](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/public-api.md)
- [Accessibility](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/accessibility.md)
- [Release notes](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/release-notes-2.8.0.md)

## Build

```bash
pnpm build:adaptive
```
