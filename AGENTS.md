# ArgFit UI agent instructions

Storybook is the single source of truth for public component behavior and documentation.

Before creating or changing a public component, read and follow the canonical workflow:

`projects/showcase/src/stories/component-workflow.docs.mdx`

When an MCP client is available, use the project server (`pnpm mcp`) to search components,
inspect their exact API and validate consumer snippets. MCP output is generated from Storybook
and Compodoc; it never overrides the source stories or public TypeScript API.

Do not add new component documentation to `projects/argfit-ui-docs`. Keep stories and
MDX beside the adaptive component, expose vendor-neutral APIs, validate desktop/mobile
and dark/light, and run the checks required by the workflow before declaring the work
complete.

## Delivery branches

When verified ArgFit UI work is complete, integrate it into `develop` and verify
that `origin/develop` contains the delivery. Remove the merged branches created
for that delivery. Preserve unrelated branches and worktrees with pending changes.

## Reconcile with develop first (mandatory)

`develop` is the trunk. Every change starts from its tip and ends back on it.
This is not advice: `pnpm guard:integration` runs first inside `pnpm test:all`,
which the pre-commit hook runs, and it fails when `HEAD` does not contain
`origin/develop`.

Before writing any code:

```
git fetch origin develop
git merge origin/develop
pnpm install --frozen-lockfile
```

The install is part of the step, not an afterthought: a merge moves
`pnpm-lock.yaml`, and a stale `node_modules` fails tests for reasons that have
nothing to do with the code. Run `pnpm test:all` and confirm the tree is green
*before* starting, so any failure you see later is yours.

Reconciling means keeping both intents. Resolving a conflict by taking one side
whole is how a feature or its tests disappear without anyone noticing:

- Where both sides added something, keep both.
- Where both sides answered the same design question differently, keep the
  reading that is newer and has a test defending it, leave the other side's
  helper where it still applies, and record in the commit message which reading
  won and why.
- After resolving, grep for the other side's public API: an input, label or
  option that no longer appears anywhere is a regression you introduced, not a
  conflict you solved.

Before declaring the work complete: `pnpm test:all`, then merge into `develop`
and verify `origin/develop` contains it. Work that only exists on a feature
branch, in a stash, or in an unmerged worktree is not delivered.

`develop` may be checked out in another worktree (`git worktree list`), in which
case `git checkout develop` is refused here; merge from that worktree instead.
If a stale base is genuinely deliberate, set `ARGFIT_ALLOW_STALE_BASE=1` and say
why in the commit message, rather than bypassing the hook with `--no-verify`.
