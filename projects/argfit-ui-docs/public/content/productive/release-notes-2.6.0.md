# ArgFit UI 2.6.0

This stable release improves how the calendar presents crowded schedules, how nested selectors handle Escape, and how controls and charts fit narrow layouts.

## Calendar

- Day and week grids show timed events outside `minTime` and `maxTime` in expandable groups. Open a group with Enter or Space and activate the event to see its details.
- Events clipped by the grid retain their actual start and end times. Continuation arrows and accessible labels identify the clipped edges.
- The all-day row initially shows three events per column. Set `[allDayMaxRows]` to change that limit and `labels.moreTemplate` to customize the disclosure label.

## Controls and charts

- Escape closes an open desktop date or time picker and returns focus to its field. A subsequent Escape can close the enclosing drawer. The time picker panel announces its field label or “Elegir hora.”
- A desktop input counter can show four digits in a 180 px column. Buttons in `af-popover variant="actions"` fill their rows and align their labels to the start.
- Stacked horizontal bars hide value labels that cannot fit. Numeric region labels in stacked charts appear when the visible band has room. The values remain available in the tooltip and data table.
- The time-only picker omits its bottom button bar. The date picker offers Today and Clear.

[Component stories and API documentation](https://argfit-ui.oroyajs.com/storybook/)

## Upgrade

Install the ArgFit UI packages together at `2.6.0`, available under the npm `latest` dist-tag. `allDayMaxRows` is optional, and existing Calendar integrations gain the event disclosures automatically.

[Stable installation guide](https://argfit-ui.oroyajs.com/quickstart)

The official MCP serves the 2.6.0 catalog and release notes. Use `get_release_notes` with `{"fromVersion":"2.5.1","version":"2.6.0"}` to read the changes since the previous stable release.

[MCP client setup](https://argfit-ui.oroyajs.com/storybook/?path=/docs/getting-started-ai-mcp--docs)
