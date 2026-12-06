import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const repositoryRoot = resolve(import.meta.dirname, '..');
const workspaceRequire = createRequire(join(repositoryRoot, 'tools', 'mcp', 'package.json'));
const { Client } = await import(pathToFileURL(
  workspaceRequire.resolve('@modelcontextprotocol/sdk/client/index.js'),
).href);
const { StdioClientTransport } = await import(pathToFileURL(
  workspaceRequire.resolve('@modelcontextprotocol/sdk/client/stdio.js'),
).href);
const { StreamableHTTPClientTransport } = await import(pathToFileURL(
  workspaceRequire.resolve('@modelcontextprotocol/sdk/client/streamableHttp.js'),
).href);

const [mode, target, expectedVersion] = process.argv.slice(2);
const publicOrigin = 'https://argfit-ui.oroyajs.com';

if (mode === '--url' && target) {
  const url = new URL(target);
  await verify(new StreamableHTTPClientTransport(url), expectedVersion, url.origin, true);
} else if (mode === '--published' && target) {
  await verifyPackage(target);
} else if (!mode) {
  await verifyPackage();
} else {
  throw new Error('Usage: node tools/mcp-package-smoke.mjs [--published VERSION | --url URL [VERSION]]');
}

async function verifyPackage(publishedVersion) {
  const temporaryRoot = await mkdtemp(join(tmpdir(), 'argfit-ui-mcp-npx-'));
  const consumerDirectory = join(temporaryRoot, 'consumer');

  try {
    await mkdir(consumerDirectory);
    let source = `@argfit-ui/mcp@${publishedVersion}`;
    if (!publishedVersion) {
      const stagedPackage = join(repositoryRoot, 'dist', 'argfit-ui-mcp');
      const pack = runNpm(['pack', stagedPackage, '--pack-destination', temporaryRoot, '--json'], repositoryRoot);
      const [{ filename }] = JSON.parse(pack.stdout);
      source = join(temporaryRoot, filename);
    }

    runNpm([
      'install', '--ignore-scripts', '--no-audit', '--no-fund', '--fetch-retries=0',
      '--prefix', consumerDirectory, ...(publishedVersion ? ['--cache', join(temporaryRoot, 'npm-cache')] : []),
      source,
    ], consumerDirectory);
    const installedManifest = JSON.parse(await readFile(
      join(consumerDirectory, 'node_modules', '@argfit-ui', 'mcp', 'package.json'),
      'utf8',
    ));
    if (publishedVersion) assert.equal(installedManifest.version, publishedVersion);

    const npx = npmExecutable('npx', ['--no-install', 'argfit-ui-mcp']);
    await verify(new StdioClientTransport({
      command: npx.command,
      args: npx.args,
      cwd: consumerDirectory,
      env: { ARGFIT_STORYBOOK_ORIGIN: '' },
      stderr: 'pipe',
    }), installedManifest.version, publicOrigin, Boolean(publishedVersion));
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
}

async function verify(transport, version, storybookOrigin, openStorybook) {
  const client = new Client({ name: 'argfit-ui-mcp-smoke', version: '1.0.0' });
  const requestOptions = { timeout: 15_000 };

  try {
    await client.connect(transport, requestOptions);
    const { tools } = await client.listTools(undefined, requestOptions);
    assert.equal(tools.length, 7);
    assert.ok(tools.some(({ name }) => name === 'get_component'));
    assert.ok(tools.some(({ name }) => name === 'validate_usage'));

    const result = await client.callTool({
      name: 'get_component',
      arguments: { component: 'AfSelect', version },
    }, undefined, requestOptions);
    assert.ok(!result.isError, JSON.stringify(result.content));
    const { component, catalog } = result.structuredContent;
    assert.equal(component.className, 'AfSelectComponent');
    if (version) assert.equal(catalog.version, version);
    const docsUrl = new URL(component.docsUrl);
    assert.equal(docsUrl.origin, storybookOrigin);
    assert.match(docsUrl.pathname, /^\/storybook(?:\/|$)/);

    if (openStorybook) {
      const response = await fetch(docsUrl, { signal: AbortSignal.timeout(15_000) });
      assert.ok(response.ok, `Storybook returned HTTP ${response.status}.`);
      assert.match(response.headers.get('content-type') ?? '', /text\/html/);
      await response.body?.cancel();

      const docsId = docsUrl.searchParams.get('path')?.split('/').at(-1);
      const index = await fetch(new URL('index.json', docsUrl), { signal: AbortSignal.timeout(15_000) });
      assert.ok(index.ok, `Storybook index returned HTTP ${index.status}.`);
      assert.equal((await index.json()).entries?.[docsId]?.type, 'docs');
    }

    const validation = await client.callTool({
      name: 'validate_usage',
      arguments: { snippet: '<af-select [options]="options" [searchable]="true" />', version },
    }, undefined, requestOptions);
    assert.ok(!validation.isError, JSON.stringify(validation.content));
    assert.equal(validation.structuredContent?.valid, true, JSON.stringify(validation.structuredContent));

    const release = await client.callTool({ name: 'get_release_notes' }, undefined, requestOptions);
    assert.ok(!release.isError, JSON.stringify(release.content));
    assert.equal(release.structuredContent?.version, catalog.version);
    assert.ok(release.structuredContent?.releases?.[0]?.markdown);

    const transportName = transport instanceof StdioClientTransport ? 'STDIO' : 'Streamable HTTP';
    console.log(`ArgFit UI MCP ${transportName} passed (${catalog.version}): ${tools.length} tools, get_component, validate_usage, ${docsUrl.href}.`);
  } finally {
    await client.close();
  }
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 90_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${result.error?.message ?? result.stderr ?? result.stdout}`);
  }
  return result;
}

function runNpm(args, cwd) {
  const invocation = npmExecutable('npm', args);
  return run(invocation.command, invocation.args, cwd);
}

function npmExecutable(name, args) {
  if (process.platform !== 'win32') return { command: name, args };
  const cliName = `${name}-cli.js`;
  const candidates = [
    join(dirname(process.execPath), 'node_modules', 'npm', 'bin', cliName),
    resolve(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', cliName),
  ];
  const cli = candidates.find((candidate) => existsSync(candidate));
  if (!cli) throw new Error(`Unable to locate ${cliName} beside ${process.execPath}.`);
  return { command: process.execPath, args: [cli, ...args] };
}
