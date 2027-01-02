# Production Release Checklist

Use this checklist before tagging or publishing ArgFit UI `3.0.0` production packages.

## Version And Metadata

- Confirm the root `package.json` version is `3.0.0`.
- Confirm the six publishable manifests under `projects/` and `tools/mcp/package.json` use `3.0.0`.
- Confirm every internal `@argfit-ui/*` peer dependency is pinned to `3.0.0`.
- Confirm every publishable package has `publishConfig.access = public`.
- Confirm every publishable package has `publishConfig.tag = latest`.
- Confirm no production package version contains a prerelease identifier.

## Documentation

- Confirm `CHANGELOG.md` contains the `3.0.0` production entry.
- Confirm `docs/productive/release-notes-3.0.0.md` describes the shipped release.
- Confirm `docs/productive/migration-2-to-3.md` documents framework requirements and renderer changes.
- Confirm `docs/productive/release-operations.md` and `docs/productive/support-policy.md` match the current production process.
- Confirm the docs app exposes release notes, release operations, support policy and this checklist.

## Local Gate

Run the full production gate from a clean dependency install when possible:

```bash
pnpm install --frozen-lockfile
pnpm release:production:check
```

The gate must complete the Beta+ regression substrate, rebuild the stable packages, create `dist/production-tarballs/`, measure production budgets and run the production smoke.

## Tagging

Only tag after the local gate and CI are green:

```bash
git tag -a v3.0.0 -m "ArgFit UI 3.0.0"
git push origin v3.0.0
```

Production tags must be stable semver tags without prerelease identifiers.

## Publish Verification

The `publish-production.yml` workflow must publish with npm `latest`:

- workflow trigger is `v3.*.*` or a validated manual dispatch
- workflow runs `pnpm release:production:check`
- workflow rebuilds all seven packages with `pnpm build:packages` after the gate
- workflow rejects package versions that do not match the tag
- workflow rejects `publishConfig.tag` values other than `latest`
- workflow verifies the official MCP endpoint serves the tagged version before publishing
- workflow publishes all seven dist packages with `npm publish --tag latest --access public`

After publish, verify npm shows `@argfit-ui/core`, `@argfit-ui/primitives`, `@argfit-ui/chart-runtime`, `@argfit-ui/desktop`, `@argfit-ui/mobile`, `@argfit-ui/adaptive` and `@argfit-ui/mcp` on version `3.0.0` under the `latest` dist-tag.

Validate both MCP transports after deployment and publication.

```bash
node tools/mcp-package-smoke.mjs --url https://argfit-ui.oroyajs.com/mcp 3.0.0
node tools/mcp-package-smoke.mjs --published 3.0.0
```

## Rollback And Recovery

If the workflow fails after any package publishes, stop and follow [release operations](./release-operations.md). Do not republish the same version. Publish a patch release if consumers could receive a partial or inconsistent package set.
