# Productive Quality Gates

ArgFit UI uses `pnpm release:production:check` as the mandatory production-readiness gate.

The gate keeps the broad Beta+ validation substrate for regression coverage, then rebuilds and verifies stable `1.0.0` production packages.

## Required Local Gate

```bash
pnpm release:production:check
```

## Mandatory Checks

- architecture guard
- regression guard
- full library and showcase tests
- accessibility audit across the workspace test targets
- Beta+ packaging, API guard and external consumer compatibility smoke
- focused Beta+ accessibility audit
- focused Beta+ visual smoke
- production package dry-run and tarball packaging
- production package smoke
- production performance budgets

## Performance Budgets

These budgets are enforced by `pnpm measure:production-performance:dist`.

| Artifact | Budget |
| --- | --- |
| Showcase initial asset total | `2.254 MB` raw |
| Showcase main bundle | `2.185 MB` raw |
| Showcase styles bundle | `41 kB` raw |
| Production tarball total | `1,881 kB` |
| `@argfit-ui/core` tarball | `542 kB` |
| `@argfit-ui/chart-runtime` tarball | `75 kB` |
| `@argfit-ui/primitives` tarball | `34.5 kB` |
| `@argfit-ui/adaptive` tarball | `349 kB` |
| `@argfit-ui/desktop` tarball | `429 kB` |
| `@argfit-ui/mobile` tarball | `376 kB` |
| `@argfit-ui/mcp` tarball | `98 kB` |

## Exceptions

The 3.0.0 thresholds use measured Windows production archives with about
5% headroom where 2.8 was exceeded. Core measured 516,063 bytes, including
the shared Calendar contracts and nine Latin WOFF2 files (296,300 bytes
before packing). The fonts are loaded only by importing the optional CSS.
Adaptive measured 332,137 bytes with Calendar PRO views and interactions.
MCP measured 93,045 bytes with the updated catalog and release history.
All seven archives totaled 1,791,249 bytes. The initial showcase and other
individual package budgets are unchanged.

The 2.8.0 thresholds account for AfAutocomplete and its source maps. Core
ships the shared search, pagination and keyboard logic, adaptive ships the
public facade, and the desktop and mobile packages ship their respective
listbox and bottom sheet renderers.

The Linux CI archives measured 194,143 bytes for core, 251,298 for adaptive,
404,209 for desktop, 353,270 for mobile and 1,397,099 in total. The Windows
pack dry run measured 194,424, 253,830, 407,932 and 357,396 bytes for those four
packages, respectively. The updated ceilings allow roughly 5% above the larger
measurements. The aggregate ceiling also accounts for the other three packages.

The 2.7.0 thresholds for core, primitives, desktop, mobile and the aggregate
were recalibrated at roughly 5% above the candidate measured in CI. Core added
calendar layout, movement and hierarchy logic. Primitives added shared move
animation. Both renderers ship the multi-day calendar and keyboard and
accessibility behavior for lists and hierarchies. Those capabilities and their
source maps account for growth in the published artifacts.

The 2.7.0 candidate measured 179,961 bytes for core, 32,796 for primitives,
376,217 for desktop, 323,420 for mobile and 1,313,451 in total. The eager
showcase, chart runtime and MCP thresholds retain their existing limits.

The adaptive threshold moved from 238 kB to 245 kB later in the 2.7.0 cycle.
Twelve form controls and the listbox now keep following their `value` or
`checked` input after the user changes it, and the listbox exposes its search and
accessible name inputs. The package measured 242,434 bytes, including source
maps.

If a budget ever needs to move, the exception must be documented in this file in the same change that updates the threshold and the rationale must explain why the increase is unavoidable.

## CI Expectation

CI must execute `pnpm release:production:check` on `pull_request` and on pushes to `main`, and it must upload the generated production tarballs and visual smoke screenshots for debugging.
