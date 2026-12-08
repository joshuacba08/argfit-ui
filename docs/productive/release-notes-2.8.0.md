# ArgFit UI 2.8.0

This stable release adds an adaptive autocomplete for searching long or remote catalogs.

## Autocomplete

- `AfAutocomplete` filters a local list, or emits `searchChange` so your application can query a remote source. Remote searches wait for `debounceTime` (250 ms by default) and for the `minSearchLength`.
- As the list nears its end, `loadMore` emits `{ query, offset }` once per page. Set `hasMore` to false when the source has no more results, and `loadingMore` while the next page loads.
- Discard responses for an older query in your application, for example with `switchMap`. The component keeps the visible options while a new search is loading.
- Set `allowCreate` to offer creating the typed term. The component emits `createRequest` with that term; your application creates the record and selects it.
- On desktop the field opens an ARIA listbox. Use the arrow keys, Home and End to move, Enter to select and Escape to close. On viewports up to 760 px the search opens in a bottom sheet with touch-sized rows.
- Use the `afAutocompleteOption`, `afAutocompleteEmpty` and `afAutocompleteFooter` templates to customize rows, the empty state and the footer. The component also works with Angular forms.

## Fixes

- Live regions stay visually hidden, so announcements from Calendar and other components no longer appear on screen.

## Upgrade

Install the seven ArgFit UI packages together at `2.8.0`. They use matching internal peer versions and the npm `latest` dist-tag. Component stories and API examples are available in [Storybook](https://argfit-ui.oroyajs.com/storybook/).

Use the MCP tool `get_release_notes` with `{"fromVersion":"2.7.0","version":"2.8.0"}` to read the changes since the previous stable release. See the [MCP client setup](https://argfit-ui.oroyajs.com/storybook/?path=/docs/getting-started-ai-mcp--docs).
