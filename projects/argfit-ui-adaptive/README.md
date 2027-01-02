# @argfit-ui/adaptive

Primary consumer component package for ArgFit UI `3.0.0`.

It contains lightweight orchestration components that select desktop or mobile renderers through `AfPlatformService`. Adaptive components should not import PrimeNG or Ionic directly, and application consumers should normally use this package for UI components.

## Install

Use the [Angular 22 quickstart](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quickstart.md) for installation and the [v3 migration guide](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/migration-2-to-3.md) to upgrade.

Install the renderer dependencies in your Angular app.

```bash
pnpm add @angular/aria@22.3.6 @angular/cdk@22.3.6 @angular/forms@^22.3.0 @ionic/angular@^9.1.2 @lucide/angular@^1.98.0 @ng-icons/core@^33.0.0 echarts@^6.1.0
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
- [Release notes](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/release-notes-3.0.0.md)

## Build

```bash
pnpm build:adaptive
```
