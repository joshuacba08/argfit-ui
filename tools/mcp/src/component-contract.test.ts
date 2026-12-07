import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';

import { loadCatalog } from './catalog.js';
import { createArgfitMcpServer } from './server.js';

interface ComponentPayload {
  readonly component: {
    readonly example: { readonly template: string };
    readonly types: readonly { readonly name: string; readonly declaration: string }[];
    readonly directives: readonly { readonly name: string; readonly selector: string; readonly inputs: readonly string[] }[];
  };
}

describe('get_component gives an agent what it needs to write code', () => {
  const cleanup: Array<() => Promise<void>> = [];

  afterEach(async () => {
    await Promise.all(cleanup.splice(0).map((close) => close()));
  });

  async function getComponent(name: string): Promise<ComponentPayload['component']> {
    const server = createArgfitMcpServer({ catalog: loadCatalog() });
    const client = new Client({ name: 'argfit-mcp-test', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    cleanup.push(async () => {
      await client.close();
      await server.close();
    });
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    const result = await client.callTool({ name: 'get_component', arguments: { component: name } });
    return (result.structuredContent as unknown as ComponentPayload).component;
  }

  it('defines the types named by its API, including the nested ones', async () => {
    const { types } = await getComponent('AfDataTable');
    const column = types.find((type) => type.name === 'AfDataTableColumn');

    expect(column?.declaration).toContain('key');
    expect(column?.declaration).toContain('header');
    // Only reachable through AfDataTableColumn, not through an input.
    expect(types.map((type) => type.name)).toContain('AfDataTableColumnPriority');
  });

  it('lists the template directives with the import name and selector', async () => {
    const { directives } = await getComponent('AfDataTable');

    expect(directives.map((directive) => directive.name)).toEqual(
      expect.arrayContaining(['AfDataTableCellDirective', 'AfDataTableExpandedRowDirective']),
    );
    expect(directives.every((directive) => directive.selector.length > 0)).toBe(true);
  });

  it('drops the story canvas wrapper from the example', async () => {
    const { example } = await getComponent('AfDataTable');

    expect(example.template.startsWith('<af-data-table')).toBe(true);
    expect(example.template).not.toContain('af-story-');
  });

  it('shows the real selector and binds outputs as events', async () => {
    const { example } = await getComponent('AfOrganizationChart');

    expect(example.template).toContain('<af-organization-chart\n');
    expect(example.template).not.toContain('story-host');
    expect(example.template).toContain('(nodePressed)="nodePressed($event)"');
  });
});
