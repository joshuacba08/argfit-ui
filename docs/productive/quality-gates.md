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
| Production tarball total | `1,380 kB` |
| `@argfit-ui/core` tarball | `190 kB` |
| `@argfit-ui/chart-runtime` tarball | `75 kB` |
| `@argfit-ui/primitives` tarball | `34.5 kB` |
| `@argfit-ui/adaptive` tarball | `245 kB` |
| `@argfit-ui/desktop` tarball | `397 kB` |
| `@argfit-ui/mobile` tarball | `341 kB` |
| `@argfit-ui/mcp` tarball | `90.5 kB` |

## Exceptions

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
