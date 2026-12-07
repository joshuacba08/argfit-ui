import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { PRODUCTIVE_COMPONENT_DOCS } from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

type PreviewTab = 'compact' | 'full';

interface LlmEndpoint {
  readonly id: 'compact' | 'full';
  readonly label: string;
  readonly mode: string;
  readonly path: string;
  readonly canonicalUrl: string;
  readonly aliasUrl: string;
  readonly summary: string;
}

interface AgentStep {
  readonly index: string;
  readonly title: string;
  readonly body: string;
}

const CANONICAL_ORIGIN = 'https://argfit-ui.oroyajs.com';

const LLM_ENDPOINTS: readonly LlmEndpoint[] = [
  {
    id: 'compact',
    label: '/llms.txt',
    mode: 'compact',
    path: '/llms.txt',
    canonicalUrl: `${CANONICAL_ORIGIN}/llms.txt`,
    aliasUrl: `${CANONICAL_ORIGIN}/llms/llms.txt`,
    summary: 'Concise index of the core ArgFit UI pages, public packages, install commands and entry points.',
  },
  {
    id: 'full',
    label: '/llms-full.txt',
    mode: 'full',
    path: '/llms-full.txt',
    canonicalUrl: `${CANONICAL_ORIGIN}/llms-full.txt`,
    aliasUrl: `${CANONICAL_ORIGIN}/llms/llms-full.txt`,
    summary: 'Expanded machine-readable context with package boundaries, theming posture and the full component catalog.',
  },
];

const AGENT_FLOW: readonly AgentStep[] = [
  {
    index: '01',
    title: 'Index with /llms.txt first',
    body: 'Start with /llms.txt when you need navigation, install commands, canonical links or the public package map.',
  },
  {
    index: '02',
    title: 'Load /llms-full.txt before generating code',
    body: 'Use /llms-full.txt before scaffolding screens, planning migrations or making component-level recommendations.',
  },
  {
    index: '03',
    title: 'Default to @argfit-ui/adaptive',
    body: 'Prefer @argfit-ui/adaptive imports for application code; keep desktop and mobile packages as intentional opt-in paths.',
  },
  {
    index: '04',
    title: 'Verify exact contracts on component pages or MCP',
    body: 'Check component detail pages or the ArgFit MCP server for exact selectors, inputs, outputs, slots and live snippets.',
  },
];

const COMPACT_EXCERPT = [
  '# ArgFit UI',
  '',
  '> Adaptive Angular UI framework for product surfaces.',
  '',
  'Canonical documentation domain: https://argfit-ui.oroyajs.com',
  '',
  '## LLM Endpoints',
  '- [Compact text index](https://argfit-ui.oroyajs.com/llms.txt)',
  '- [Full text context](https://argfit-ui.oroyajs.com/llms-full.txt)',
  '- [PrimeNG-style compact alias](https://argfit-ui.oroyajs.com/llms/llms.txt)',
  '',
  '## Documentation',
  '- [Quickstart](https://argfit-ui.oroyajs.com/quickstart)',
  '- [Components](https://argfit-ui.oroyajs.com/components)',
  '- [API Reference](https://argfit-ui.oroyajs.com/api)',
  '',
  '## Public Packages',
  '- @argfit-ui/adaptive: recommended application-facing semantic components.',
  '- @argfit-ui/core: bootstrap, theme runtime, platform runtime and shared types.',
].join('\n');

const FULL_EXCERPT = [
  '# ArgFit UI — Full Context',
  '',
  '## Package Architecture',
  '1. Application code imports @argfit-ui/adaptive (plus /chart and /calendar secondary entry points).',
  '2. @argfit-ui/desktop (PrimeNG internal) and @argfit-ui/mobile (Ionic internal) resolve at runtime.',
  '3. @argfit-ui/core owns tokens, dark/light themes, AfPlatformService and AfToastService.',
  '',
  '## Component Families (72 public components)',
  '- Foundation & base composition: AfButton, AfCard, AfDialog, AfInput, AfPageShell, ...',
  '- Data display & tables: AfDataTable, AfTreeTable, AfOrganizationChart, AfKanban, ...',
  '- Calendar & scheduling: AfCalendar, AfCalendarDayTimeline, AfCalendarWeekLoad, ...',
  '- Charts & analytics: AfChart (@argfit-ui/adaptive/chart), AfChartCard, AfAnalyticsCard, ...',
].join('\n');

const MCP_SNIPPET = [
  '# Start the local ArgFit UI MCP server (Storybook + Compodoc catalog)',
  'pnpm mcp',
].join('\n');

const NEXT_STEPS: ReadonlyArray<{
  readonly icon: AfIconName;
  readonly title: string;
  readonly body: string;
  readonly route: string;
}> = [
  {
    icon: 'grid-2x2',
    title: 'Component catalog',
    body: 'Browse interactive examples, selectors, inputs and theming tables for all 72 components.',
    route: '/components',
  },
  {
    icon: 'table',
    title: 'API reference',
    body: 'Inspect every public package, bootstrap provider and shared TypeScript contract.',
    route: '/api',
  },
  {
    icon: 'zap',
    title: 'Quickstart',
    body: 'Install, bootstrap provideArgfitUi() and validate your Angular 21 workspace.',
    route: '/quickstart',
  },
];

const LLMS_TOC = [
  { id: 'endpoints', label: 'Endpoints' },
  { id: 'agent-flow', label: 'Agent workflow' },
  { id: 'preview', label: 'File preview' },
  { id: 'mcp', label: 'MCP integration' },
  { id: 'next-steps', label: 'Next steps' },
] as const;

@Component({
  selector: 'app-docs-llms-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-llms.page.scss',
  template: `
    <div class="docs-llms-layout">
      <div class="docs-llms-content">
        <nav class="docs-llms-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-llms-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>LLMs.txt</span>
        </nav>

        <header class="docs-llms-header">
          <div class="docs-llms-header__title-row">
            <h1>LLMs.txt</h1>
            <span class="docs-llms-pill">argfit-ui.oroyajs.com</span>
          </div>
          <p class="docs-llms-header__lead">
            Machine-readable documentation endpoints for AI coding agents, assistants and retrieval pipelines.
            Both root paths and PrimeNG-style <code>/llms/*</code> aliases stay synchronized with the public docs.
          </p>
          <div class="docs-llms-actions">
            <a href="/llms.txt" class="docs-llms-btn docs-llms-btn--primary">
              Open /llms.txt <af-icon name="external-link" size="xs" />
            </a>
            <a href="/llms-full.txt" class="docs-llms-btn">
              Open /llms-full.txt <af-icon name="external-link" size="xs" />
            </a>
            <a href="/storybook/?path=/docs/getting-started-ai-mcp--docs" class="docs-llms-btn docs-llms-btn--ghost">
              MCP guide <af-icon name="external-link" size="xs" />
            </a>
          </div>
        </header>

        <section id="endpoints" class="docs-llms-section" aria-labelledby="llms-endpoints-heading">
          <h2 id="llms-endpoints-heading">Endpoints</h2>
          <div class="docs-llms-endpoints">
            @for (endpoint of endpoints; track endpoint.path) {
              <article class="docs-llms-endpoint">
                <div class="docs-llms-endpoint__head">
                  <h3>{{ endpoint.label }}</h3>
                  <span class="docs-llms-mode" [class.is-full]="endpoint.id === 'full'">{{ endpoint.mode }}</span>
                </div>

                <p class="docs-llms-endpoint__summary">{{ endpoint.summary }}</p>

                <div class="docs-llms-url-list">
                  <div class="docs-llms-url-row">
                    <span class="docs-llms-url-row__label">Canonical</span>
                    <code>{{ endpoint.canonicalUrl }}</code>
                    <button
                      type="button"
                      class="docs-llms-copy-btn"
                      [attr.aria-label]="'Copy ' + endpoint.canonicalUrl"
                      (click)="copyUrl(endpoint.canonicalUrl)"
                    >
                      {{ copiedUrl() === endpoint.canonicalUrl ? 'Copied' : 'Copy' }}
                    </button>
                  </div>
                  <div class="docs-llms-url-row">
                    <span class="docs-llms-url-row__label">Alias</span>
                    <code>{{ endpoint.aliasUrl }}</code>
                    <button
                      type="button"
                      class="docs-llms-copy-btn"
                      [attr.aria-label]="'Copy ' + endpoint.aliasUrl"
                      (click)="copyUrl(endpoint.aliasUrl)"
                    >
                      {{ copiedUrl() === endpoint.aliasUrl ? 'Copied' : 'Copy' }}
                    </button>
                  </div>
                </div>

                <div class="docs-llms-endpoint__foot">
                  <a [href]="endpoint.path" class="docs-llms-open-link">
                    Open raw endpoint <af-icon name="external-link" size="xs" />
                  </a>
                </div>
              </article>
            }
          </div>
        </section>

        <section id="agent-flow" class="docs-llms-section" aria-labelledby="llms-flow-heading">
          <h2 id="llms-flow-heading">How AI tools should use these files</h2>
          <ol class="docs-llms-flow">
            @for (step of agentFlow; track step.index) {
              <li class="docs-llms-flow__item">
                <span class="docs-llms-flow__num" aria-hidden="true">{{ step.index }}</span>
                <div class="docs-llms-flow__body">
                  <h3>{{ step.title }}</h3>
                  <p>{{ step.body }}</p>
                </div>
              </li>
            }
          </ol>
        </section>

        <section id="preview" class="docs-llms-section" aria-labelledby="llms-preview-heading">
          <div class="docs-llms-section__head">
            <div>
              <h2 id="llms-preview-heading">File preview</h2>
              <p class="docs-llms-section__lead">
                Structured Markdown optimized for low-token scanning and high-signal code generation.
              </p>
            </div>
            <div class="docs-llms-tabs" role="tablist" aria-label="Preview file">
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="previewTab() === 'compact'"
                [class.is-active]="previewTab() === 'compact'"
                (click)="previewTab.set('compact')"
              >llms.txt</button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="previewTab() === 'full'"
                [class.is-active]="previewTab() === 'full'"
                (click)="previewTab.set('full')"
              >llms-full.txt</button>
            </div>
          </div>

          <docs-code-block
            [code]="activePreviewCode()"
            language="plaintext"
            [filename]="activePreviewFilename()"
            [showLineNumbers]="true"
          />
        </section>

        <section id="mcp" class="docs-llms-section" aria-labelledby="llms-mcp-heading">
          <h2 id="llms-mcp-heading">Pair with the ArgFit MCP server</h2>
          <p class="docs-llms-section__lead">
            For IDE agents and local development, pair <code>/llms.txt</code> with the project MCP server generated
            from Storybook and Compodoc to search components, inspect exact APIs and validate consumer snippets.
          </p>
          <docs-code-block
            [code]="mcpSnippet"
            language="bash"
            filename="terminal"
          />
          <div class="docs-llms-note">
            <af-icon name="info" size="sm" />
            <span>
              MCP output is generated directly from Storybook stories and Compodoc metadata — it never overrides the
              public TypeScript contract.
            </span>
          </div>
        </section>

        <section id="next-steps" class="docs-llms-section" aria-labelledby="llms-next-heading">
          <h2 id="llms-next-heading">What to read next</h2>
          <div class="docs-llms-next-grid">
            @for (item of nextSteps; track item.route) {
              <a [routerLink]="item.route" class="docs-llms-next-card">
                <span class="docs-llms-next-card__icon" aria-hidden="true">
                  <af-icon [name]="item.icon" size="sm" />
                </span>
                <div class="docs-llms-next-card__body">
                  <h3>{{ item.title }}</h3>
                  <p>{{ item.body }}</p>
                </div>
                <af-icon class="docs-llms-next-card__arrow" name="arrow-right" size="xs" />
              </a>
            }
          </div>
        </section>
      </div>

      <aside class="docs-llms-rail" aria-label="On this page">
        <div class="docs-llms-rail__inner">
          <div class="docs-llms-rail__group">
            <span class="docs-llms-rail__heading">Resources</span>
            <ul class="docs-llms-rail__list">
              <li><a routerLink="/overview" class="docs-llms-rail__item">Overview</a></li>
              <li><a routerLink="/quickstart" class="docs-llms-rail__item">Quickstart</a></li>
              <li>
                <a routerLink="/components" class="docs-llms-rail__item">
                  <span>Components</span>
                  <span class="docs-llms-rail__badge">{{ componentCount }}</span>
                </a>
              </li>
              <li><a routerLink="/api" class="docs-llms-rail__item">API reference</a></li>
              <li>
                <a href="/storybook/?path=/docs/getting-started-ai-mcp--docs" class="docs-llms-rail__item">
                  <span>MCP guide</span>
                  <span class="docs-llms-rail__ext" aria-hidden="true">&#8599;</span>
                </a>
              </li>
            </ul>
          </div>

          <div class="docs-llms-rail__group">
            <span class="docs-llms-rail__heading">On this page</span>
            <ul class="docs-llms-rail__list">
              @for (item of toc; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-llms-rail__item"
                    [class.is-active]="activeSection() === item.id"
                    (click)="scrollTo(item.id)"
                  >
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          </div>
        </div>
      </aside>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsLlmsPageComponent {
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly endpoints = LLM_ENDPOINTS;
  protected readonly agentFlow = AGENT_FLOW;
  protected readonly mcpSnippet = MCP_SNIPPET;
  protected readonly nextSteps = NEXT_STEPS;
  protected readonly toc = LLMS_TOC;

  protected readonly previewTab = signal<PreviewTab>('compact');
  protected readonly activeSection = signal<string>('endpoints');
  protected readonly copiedUrl = signal<string | null>(null);

  protected readonly activePreviewCode = computed(() =>
    this.previewTab() === 'compact' ? COMPACT_EXCERPT : FULL_EXCERPT,
  );

  protected readonly activePreviewFilename = computed(() =>
    this.previewTab() === 'compact' ? 'llms.txt' : 'llms-full.txt',
  );

  protected copyUrl(url: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url);
    }
    this.copiedUrl.set(url);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (this.copiedUrl() === url) {
          this.copiedUrl.set(null);
        }
      }, 1600);
    }
  }

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
