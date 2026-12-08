# @argfit-ui/mcp

Read-only Model Context Protocol server generated from the canonical ArgFit UI Storybook,
public Angular API and design tokens.

## Streamable HTTP

Point a compatible MCP client to [https://argfit-ui.oroyajs.com/mcp](https://argfit-ui.oroyajs.com/mcp).
The public endpoint requires no token.

## STDIO

Install Node.js 22 or newer and register this launch command in your MCP client.

```bash
npx -y @argfit-ui/mcp
```

For local development inside this repository use `pnpm mcp`. The server exposes component
search, exact API lookup, composition recommendations, canonical usage generation, static
usage validation, release notes and token lookup. It never writes consumer files or invents undocumented APIs.

Verify either connection with `get_component` for `AfSelect`, then run `validate_usage`
on one of your snippets. The installed server links to the public Storybook by default.
Set `ARGFIT_STORYBOOK_ORIGIN` when you use a different Storybook deployment.

Call `get_release_notes` without arguments for the server version, or pass
`{"fromVersion":"2.7.0","version":"2.8.0"}` to compare those releases.

[Client setup and usage guide](https://argfit-ui.oroyajs.com/storybook/?path=/docs/getting-started-ai-mcp--docs).
