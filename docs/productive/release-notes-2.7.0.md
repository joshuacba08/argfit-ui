# ArgFit UI 2.7.0

This stable release improves crowded calendars and keyboard navigation across Kanban, lists and hierarchies.

## Calendar

- In calendar grids arranged by date, an all-day event that spans several days appears as one continuous bar. Continuation markers show when the event extends beyond the visible dates.
- The month view uses the cell height and density to determine how many events fit. Use the overflow button with a mouse or keyboard to reveal the remaining events.
- In day view, a timed event that crosses midnight keeps its continuation beyond midnight.

## Kanban, lists and hierarchies

- Kanban calculates moves from the visible board and preserves the position of filtered cards. Move animations respect reduced-motion preferences and can be disabled with `animateMoves`.
- Order lists report only the items that moved. Pick lists preserve the selection in the other column and avoid duplicate transfers. Both announce changes and keep focus on an item after the action.
- Tree and Tree Table expose hierarchy and selection to assistive technology. Use arrow keys to navigate within the widget and Home or End to reach its edges.
- For browser tests that target the DOM, focus the Tree row with `role="treeitem"`. In Tree Table target the desktop row or mobile tree item. Expansion and selection indicators no longer have their own tab stops.

## Upgrade

Install the seven ArgFit UI packages together at `2.7.0`. They use matching internal peer versions and the npm `latest` dist-tag. Component stories and API examples are available in [Storybook](https://argfit-ui.oroyajs.com/storybook/).

Use the MCP tool `get_release_notes` with `{"fromVersion":"2.6.0","version":"2.7.0"}` to read the changes since the previous stable release. See the [MCP client setup](https://argfit-ui.oroyajs.com/storybook/?path=/docs/getting-started-ai-mcp--docs).
