# ArgFit UI 3.0.0

This major release moves ArgFit UI to Angular 22.3 and Ionic Angular 9. Read the [2.x to 3.0 migration guide](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/migration-2-to-3.md) before installing the npm `latest` packages.

## Calendar PRO

Schedule general events, workouts or routines. Check availability locally or remotely, reserve multiple resources and combine exclusive resources with shared capacity. Applications own booking confirmation and optional holds.

Explore recurring activities, year navigation, grouped resource timelines, mobile overlap groups, localized labels and RTL support. Review imports before applying changes and export or print the filtered schedule.

## Appearance and interaction

Combine Dark, Light or Graphite with four typography presets. Select spacing, corner radius and border contrast independently in the portal and [Storybook](https://argfit-ui.oroyajs.com/storybook/). Import `@argfit-ui/core/fonts.css` to serve the optional Latin fonts locally. Button feedback responds to pointer and keyboard input.

## Upgrade

Install the six UI packages together at 3.0.0. The seventh package, `@argfit-ui/mcp`, is for development tools. Use `get_release_notes` with `{"fromVersion":"2.8.0","version":"3.0.0"}` to compare the releases.

## Package sizes

The optional fonts, Calendar PRO and the expanded MCP catalog increase the compressed packages. The seven archives total about 1.79 MB. The [performance budgets](https://github.com/joshuacba08/argfit-ui/blob/main/docs/productive/quality-gates.md) retain the previous initial application limits.
