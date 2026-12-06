# ArgFit UI 2.5.1

This stable release improves ArgFit UI layouts on narrow screens, adds Spanish control labels on desktop and makes release history available through MCP.

The MCP also accepts calls that omit arguments for tools with no required inputs. Version 2.5.1 includes the changes from the [2.5.0 verification build](./release-notes-2.5.0.md), whose npm publication was stopped.

## Desktop controls

- The time picker shows hours and minutes side by side. Use Tab to move between controls and the arrow keys to adjust each value.
- The time-only panel opens without a bottom button bar. The date picker offers Today and Clear actions.
- Configure Spanish labels for the desktop date picker, time picker and select at application bootstrap.

```ts
import { provideArgfitUi } from '@argfit-ui/core';

export const appConfig = {
  providers: [provideArgfitUi({ locale: 'es' })],
};
```

## Responsive layout and component APIs

- Headings projected into `af-page-shell` retain their styles on mobile. To customize the desktop navigation button, pass `[sidebarLabels]="{ expand: 'Abrir navegación', collapse: 'Cerrar navegación' }"`.
- `af-chart` respects an explicit height, including compact layouts such as `[height]="120"`. For count ticks, set `integerTicks: true` on the corresponding linear axis.
- `af-input-count` keeps values such as `120` and `0,0` visible in narrow columns. Its label aligns with those of other controls.
- `af-popover` fits narrow viewports. Use `variant="actions"` for a vertical list of actions.
- Analytics card slot attributes work when the consumer imports only `AfAnalyticsCard`. The existing slot directive exports are still available.

See the [component stories and API documentation](https://argfit-ui.oroyajs.com/storybook/).

## MCP and installation

Upgrade the ArgFit UI packages together to `2.5.1`, available under the npm `latest` dist-tag. Follow the [stable installation guide](https://argfit-ui.oroyajs.com/quickstart).

Connect an MCP client to the [public Streamable HTTP endpoint](https://argfit-ui.oroyajs.com/mcp) or launch the npm package through STDIO.

```bash
npx -y @argfit-ui/mcp@2.5.1
```

Call `get_release_notes` without arguments to read the connected version's notes. To list the changes since 2.4.0, pass `{"fromVersion":"2.4.0","version":"2.5.1"}`. The adaptive and MCP npm packages also include the changelog.

The MCP tarball is approximately 84 KiB with the bundled changelog and release history. Its package budget is 90,500 bytes.

[MCP client setup](https://argfit-ui.oroyajs.com/storybook/?path=/docs/getting-started-ai-mcp--docs)
