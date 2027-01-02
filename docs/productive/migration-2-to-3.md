# Migrating from ArgFit UI 2.x to 3.0

Applications on Angular 21 should pin all ArgFit UI packages to 2.8.0 until the framework upgrade is complete. Upgrade Angular with its CLI migrations, then install the matching packages using the [quickstart](./quickstart.md).

## Package changes

| Package | Action |
| --- | --- |
| `@argfit-ui/core` | Use Angular 22.3, TypeScript 6.0 and Node 22.22.3+, 24.15+ or 26.x. Keep `provideArgfitUi`. The new appearance settings are optional. |
| `@argfit-ui/primitives` | Align CDK with Angular 22.3. Install the icon peers from the quickstart. |
| `@argfit-ui/desktop` | Remove PrimeNG and `providePrimeNG()` if your application has no independent use for them. Buttons, passwords, selects and date/time pickers now use native controls and CDK. |
| `@argfit-ui/mobile` | Upgrade Ionic Angular to 9.1.2 or later within 9.x. Keep `provideIonicAngular()` and retest overlays and touch interactions. |
| `@argfit-ui/adaptive` | Keep the public imports and test forms, keyboard focus and validation in both renderers. Calendar booking controls are optional. |
| `@argfit-ui/chart-runtime` | Keep ECharts 6.1 and import charts through `@argfit-ui/adaptive/chart`. |
| `@argfit-ui/mcp` | Pin the CLI or STDIO launcher to 3.0.0 and reconnect clients to refresh the component catalog. |

## Verify your application

Replace selectors targeting PrimeNG markup such as `data-pc-*` and `p-*` classes with accessible roles and ArgFit styling tokens. Check global styles for duplicate box-sizing resets. Check that disabled select options receive focus without being selectable and that remote search results are not filtered twice.

Test a keyboard-only form submission and a touch scroll over a button. For scheduling apps, verify overlapping events and booking conflicts before persisting changes. Existing theme palettes keep their original spacing and radii until you opt in.
